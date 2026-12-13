import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '../../pipes/translate-pipe';
import { DebtRequestResponseDto, DebtRequestService } from '../../services/debt-request/debt-request';
import { NotificationService } from '../../services/notification/notification';
import { HttpClient } from '@angular/common/http';
import { AccountService } from '../../services/account/account';
import { Account } from '../../models/Account';
import { CustomDropdownComponent, DropdownOption } from '../../components/common/custom-dropdown/custom-dropdown';

interface ContactOption {
  email: string;
  name?: string | null;
}

@Component({
  selector: 'app-debt-requests',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslatePipe, CustomDropdownComponent],
  templateUrl: './debt-requests.html',
  styleUrl: './debt-requests.scss'
})
export class DebtRequestsComponent implements OnInit {
  contacts = signal<ContactOption[]>([]);
  ownAccounts = signal<Account[]>([]);
  incomingRequests = signal<DebtRequestResponseDto[]>([]);
  outgoingRequests = signal<DebtRequestResponseDto[]>([]);
  isLoading = signal(false);
  isSubmitting = signal(false);
  readonly currencyOptions: DropdownOption[] = [
    { label: 'HUF', value: 'HUF' },
    { label: 'EUR', value: 'EUR' },
    { label: 'USD', value: 'USD' }
  ];

  private fb = inject(FormBuilder);
  private debtRequestService = inject(DebtRequestService);
  private notificationService = inject(NotificationService);
  private http = inject(HttpClient);
  private accountService = inject(AccountService);

  requestForm = this.fb.group({
    recipientEmail: ['', [Validators.required, Validators.email]],
    requesterAccountId: ['', [Validators.required]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    currency: ['HUF', [Validators.required]],
    description: ['', [Validators.maxLength(255)]]
  });

  ngOnInit(): void {
    this.loadOwnAccounts();
    this.loadContacts();
    this.refreshLists();
    this.requestForm.get('currency')?.valueChanges.subscribe(() => {
      this.ensureSelectedAccountMatchesCurrency();
    });
  }

  loadOwnAccounts(): void {
    this.accountService.getMyAccounts().subscribe({
      next: accounts => {
        this.ownAccounts.set((accounts ?? []).filter(account => account.status === 'ACTIVE'));
        const matching = this.filteredOwnAccountsByCurrency();
        if (matching.length > 0) {
          this.requestForm.patchValue({ requesterAccountId: String(matching[0].accountNumber) });
        }
      },
      error: () => {
        this.ownAccounts.set([]);
      }
    });
  }

  loadContacts(): void {
    this.http.get<any[]>('/api/contacts').subscribe({
      next: contacts => {
        this.contacts.set((contacts ?? []).map(c => ({ email: c.email, name: c.name })));
      },
      error: () => {
        this.contacts.set([]);
      }
    });
  }

  refreshLists(): void {
    this.isLoading.set(true);

    this.debtRequestService.incoming().subscribe({
      next: incoming => {
        this.incomingRequests.set(incoming ?? []);
        this.debtRequestService.outgoing().subscribe({
          next: outgoing => {
            this.outgoingRequests.set(outgoing ?? []);
            this.isLoading.set(false);
          },
          error: err => {
            this.notificationService.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error');
            this.isLoading.set(false);
          }
        });
      },
      error: err => {
        this.notificationService.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error');
        this.isLoading.set(false);
      }
    });
  }

  submitRequest(): void {
    if (this.requestForm.invalid || this.isSubmitting()) {
      this.requestForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.debtRequestService.create({
      recipientEmail: this.requestForm.value.recipientEmail?.trim() ?? '',
      requesterAccountId: Number(this.requestForm.value.requesterAccountId),
      amount: Number(this.requestForm.value.amount),
      currency: (this.requestForm.value.currency as 'HUF' | 'EUR' | 'USD') ?? 'HUF',
      description: this.requestForm.value.description?.trim() || null
    }).subscribe({
      next: () => {
        this.notificationService.show('DEBT_REQUEST.SUCCESS.CREATED', 'success');
        const matching = this.filteredOwnAccountsByCurrency('HUF');
        this.requestForm.patchValue({
          recipientEmail: '',
          requesterAccountId: matching[0] ? String(matching[0].accountNumber) : '',
          amount: null,
          currency: 'HUF',
          description: ''
        });
        this.isSubmitting.set(false);
        this.refreshLists();
      },
      error: err => {
        this.notificationService.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error');
        this.isSubmitting.set(false);
      }
    });
  }

  acceptRequest(id: number): void {
    this.debtRequestService.accept(id).subscribe({
      next: () => {
        this.notificationService.show('DEBT_REQUEST.SUCCESS.ACCEPTED', 'success');
        this.refreshLists();
      },
      error: err => {
        this.notificationService.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error');
      }
    });
  }

  declineRequest(id: number): void {
    this.debtRequestService.decline(id).subscribe({
      next: () => {
        this.notificationService.show('DEBT_REQUEST.SUCCESS.DECLINED', 'success');
        this.refreshLists();
      },
      error: err => {
        this.notificationService.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error');
      }
    });
  }

  isPending(status: string): boolean {
    return status === 'PENDING';
  }

  statusClass(status: string): string {
    switch (status) {
      case 'ACCEPTED':
        return 'debt-requests__status debt-requests__status--accepted';
      case 'DECLINED':
        return 'debt-requests__status debt-requests__status--declined';
      default:
        return 'debt-requests__status debt-requests__status--pending';
    }
  }

  filteredOwnAccountsByCurrency(currency?: string): Account[] {
    const selectedCurrency = (currency ?? this.requestForm.value.currency ?? 'HUF').toUpperCase();
    return this.ownAccounts().filter(account => (account.currency ?? '').toUpperCase() === selectedCurrency);
  }

  contactDropdownOptions(): DropdownOption[] {
    return this.contacts().map(contact => ({
      value: contact.email,
      label: `${contact.name || contact.email} (${contact.email})`
    }));
  }

  receiveAccountDropdownOptions(): DropdownOption[] {
    return this.filteredOwnAccountsByCurrency().map(account => ({
      value: String(account.accountNumber),
      label: `${account.name} (${account.accountNumber})`
    }));
  }

  onRequesterAccountSelected(value: string): void {
    this.requestForm.patchValue({ requesterAccountId: String(value ?? '') });
  }

  private ensureSelectedAccountMatchesCurrency(): void {
    const selectedAccountId = String(this.requestForm.value.requesterAccountId ?? '').trim();
    const matchingAccounts = this.filteredOwnAccountsByCurrency();
    if (!selectedAccountId) {
      this.requestForm.patchValue({ requesterAccountId: matchingAccounts[0] ? String(matchingAccounts[0].accountNumber) : '' });
      return;
    }

    const stillValid = matchingAccounts.some(account => String(account.accountNumber) === selectedAccountId);
    if (!stillValid) {
      this.requestForm.patchValue({ requesterAccountId: matchingAccounts[0] ? String(matchingAccounts[0].accountNumber) : '' });
    }
  }
}
