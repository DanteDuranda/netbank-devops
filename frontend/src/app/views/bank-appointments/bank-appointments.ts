import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  inject,
  signal,
  ViewChild
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CustomDropdownComponent, DropdownOption } from '../../components/common/custom-dropdown/custom-dropdown';
import { TranslatePipe } from '../../pipes/translate-pipe';
import { TranslationService } from '../../services/translation/translation';
import { NotificationService } from '../../services/notification/notification';
import {
  AppointmentsService,
  AppointmentDto,
  AppointmentType,
  BranchDto
} from '../../services/appointments/appointments';
import * as L from 'leaflet';

const LEAFLET_IMAGE_BASE = '/leaflet-images';

// Bundled Leaflet defaults resolve marker images from the package path; point at copied same-origin assets.
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: `${LEAFLET_IMAGE_BASE}/marker-icon-2x.png`,
  iconUrl: `${LEAFLET_IMAGE_BASE}/marker-icon.png`,
  shadowUrl: `${LEAFLET_IMAGE_BASE}/marker-shadow.png`
});

@Component({
  selector: 'app-bank-appointments',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CustomDropdownComponent, TranslatePipe],
  templateUrl: './bank-appointments.html',
  styleUrl: './bank-appointments.scss'
})
export class BankAppointmentsComponent implements AfterViewInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly translation = inject(TranslationService);
  private readonly appointmentsApi = inject(AppointmentsService);
  private readonly notification = inject(NotificationService);

  @ViewChild('mapEl') mapEl!: ElementRef<HTMLDivElement>;

  private map: any | null = null;
  private markersByBranchId = new Map<string, any>();

  readonly branches = signal<BranchDto[]>([]);

  readonly selectedBranchId = signal<string>('');
  readonly appointments = signal<AppointmentDto[]>([]);

  readonly branchOptions = computed<DropdownOption[]>(() =>
    this.branches().map(b => ({
      value: String(b.id),
      label: `${b.name} — ${b.address} (${b.city})`
    }))
  );

  readonly appointmentTypeOptions = computed<DropdownOption[]>(() => [
    { value: 'ACCOUNT_OPENING', label: this.translation.translate('APPOINTMENTS.TYPE.ACCOUNT_OPENING') },
    { value: 'CASH_WITHDRAWAL', label: this.translation.translate('APPOINTMENTS.TYPE.CASH_WITHDRAWAL') },
    { value: 'LOAN_CONSULTATION', label: this.translation.translate('APPOINTMENTS.TYPE.LOAN_CONSULTATION') },
    { value: 'GENERAL_SUPPORT', label: this.translation.translate('APPOINTMENTS.TYPE.GENERAL_SUPPORT') }
  ]);

  bookingForm = this.fb.group({
    branchId: ['', [Validators.required]],
    datetimeLocal: ['', [Validators.required]],
    type: ['GENERAL_SUPPORT' as AppointmentType, [Validators.required]]
  });

  ngAfterViewInit(): void {
    this.loadBranchesAndInitMap();
    this.loadAppointments();

    // keep dropdown selection + map selection in sync
    this.bookingForm.get('branchId')?.valueChanges.subscribe(val => {
      const id = (val ?? '').toString();
      if (!id) return;
      this.selectBranch(id, true);
    });
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
    this.markersByBranchId.clear();
  }

  selectBranch(branchId: string, fromDropdown = false): void {
    this.selectedBranchId.set(branchId);
    const branch = this.branches().find(b => String(b.id) === branchId);
    if (!branch) return;

    if (!fromDropdown) {
      this.bookingForm.patchValue({ branchId });
    }

    // center map on selected branch
    if (this.map) {
      this.map.setView([branch.lat, branch.lng], 14, { animate: true });
    }

    // open popup for UX
    const marker = this.markersByBranchId.get(branchId);
    marker?.openPopup();
  }

  canBook(): boolean {
    return this.bookingForm.valid;
  }

  book(): void {
    if (!this.bookingForm.valid) {
      this.bookingForm.markAllAsTouched();
      return;
    }

    const raw = this.bookingForm.getRawValue();
    const branchId = String(raw.branchId || '').trim();
    const datetimeLocal = String(raw.datetimeLocal || '').trim();
    const type = (raw.type || 'GENERAL_SUPPORT') as AppointmentType;

    this.appointmentsApi
      .book({
        branchId: Number(branchId),
        datetimeLocal,
        type
      })
      .subscribe({
        next: () => {
          this.notification.show('APPOINTMENTS.SUCCESS.BOOKED', 'success');
          this.bookingForm.patchValue({ datetimeLocal: '' });
          this.loadAppointments();
        },
        error: err => {
          this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error');
        }
      });
  }

  remove(appointmentId: number): void {
    this.appointmentsApi.cancel(appointmentId).subscribe({
      next: () => {
        this.notification.show('APPOINTMENTS.SUCCESS.CANCELLED', 'success');
        this.loadAppointments();
      },
      error: err => {
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error');
      }
    });
  }

  formatWhen(datetimeLocal: string): string {
    if (!datetimeLocal) return '-';
    // backend stores LocalDateTime.toString() => "YYYY-MM-DDTHH:mm:ss"
    const normalized = datetimeLocal.length >= 16 ? datetimeLocal.slice(0, 16) : datetimeLocal;
    try {
      const d = new Date(normalized);
      return new Intl.DateTimeFormat('hu-HU', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      }).format(d);
    } catch {
      return datetimeLocal;
    }
  }

  formatType(type: AppointmentType): string {
    return this.translation.translate(`APPOINTMENTS.TYPE.${type}`);
  }

  private initMap(): void {
    // Hungary-ish center
    const center: L.LatLngTuple = [47.1625, 19.5033];
    this.map = L.map(this.mapEl.nativeElement, {
      zoomControl: true
    }).setView(center, 7);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(this.map);

    this.branches().forEach(branch => {
      const marker = L.marker([branch.lat, branch.lng])
        .addTo(this.map!)
        .bindPopup(
          `<b>${branch.name}</b><br>${branch.address} (${branch.city})<br><small>${this.translation.translate('APPOINTMENTS.MAP_HINT')}</small>`
        );

      marker.on('click', () => this.selectBranch(String(branch.id)));
      this.markersByBranchId.set(String(branch.id), marker);
    });

    if (this.branches().length > 0) {
      const bounds: L.LatLngBoundsLiteral = this.branches().map(
        b => [b.lat, b.lng] as L.LatLngTuple
      );
      this.map.fitBounds(bounds, { padding: [22, 22] });
    }
  }

  private loadBranchesAndInitMap(): void {
    this.appointmentsApi.listBranches().subscribe({
      next: branches => {
        this.branches.set(branches ?? []);
        this.initMap();
      },
      error: err => {
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error');
        this.branches.set([]);
        this.initMap();
      }
    });
  }

  private loadAppointments(): void {
    this.appointmentsApi.myAppointments().subscribe({
      next: list => this.appointments.set(list ?? []),
      error: err => this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }
}

