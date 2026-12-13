import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CustomDropdownComponent, DropdownOption } from '../../components/common/custom-dropdown/custom-dropdown';
import { TranslatePipe } from '../../pipes/translate-pipe';
import { TranslationService } from '../../services/translation/translation';
import {
  AdminApiService,
  AdminUserDetail,
  AdminUserSummary,
  SpringPage
} from '../../services/admin/admin';
import { AccountPackage } from '../../models/AccountPackage';
import { Account } from '../../models/Account';
import { NotificationService } from '../../services/notification/notification';
import { AppointmentDto } from '../../services/appointments/appointments';
import { TransactionResponseDto } from '../../services/transaction/transaction';

type AdminTab = 'pending' | 'users' | 'transactions' | 'appointments' | 'packages';

@Component({
  selector: 'app-admin-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe, CustomDropdownComponent],
  templateUrl: './admin-panel.html',
  styleUrl: './admin-panel.scss'
})
export class AdminPanelComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly notification = inject(NotificationService);
  private readonly translation = inject(TranslationService);

  readonly bankStatusDropdownOptions = computed<DropdownOption[]>(() => {
    this.translation.language();
    return [
      { value: 'ACTIVE', label: this.translation.translate('ADMIN.BANK_STATUS.ACTIVE') },
      { value: 'BLOCKED', label: this.translation.translate('ADMIN.BANK_STATUS.BLOCKED') },
      { value: 'INACTIVE', label: this.translation.translate('ADMIN.BANK_STATUS.INACTIVE') }
    ];
  });

  readonly packageTypeOptions = computed<DropdownOption[]>(() => {
    this.translation.language();
    return [
      { value: 'CURRENT', label: this.translation.translate('ACCOUNT_CREATE.ACCOUNT_TYPE_CURRENT') },
      { value: 'SAVINGS', label: this.translation.translate('ACCOUNT_CREATE.ACCOUNT_TYPE_SAVINGS') }
    ];
  });

  readonly tab = signal<AdminTab>('pending');
  readonly pending = signal<AdminUserSummary[]>([]);
  readonly usersPage = signal<SpringPage<AdminUserSummary> | null>(null);
  userSearchQuery = '';
  readonly userPageIndex = signal(0);
  readonly selectedDetail = signal<AdminUserDetail | null>(null);
  readonly txPage = signal<SpringPage<TransactionResponseDto> | null>(null);
  readonly txPageIndex = signal(0);
  readonly appointments = signal<AppointmentDto[]>([]);
  readonly accountPackages = signal<AccountPackage[]>([]);
  readonly loadingPackages = signal(false);
  readonly savingPackage = signal(false);

  newPackageId = '';
  newPackageName = '';
  /** New packages are always HUF (not configurable in admin UI). */
  private readonly newPackageCurrencyFixed = 'HUF' as const;
  newPackageType: 'CURRENT' | 'SAVINGS' = 'CURRENT';
  newPackageMonthly = 0;
  newPackageTxFee = 0;
  newPackageExFee = 0;

  private static readonly PACKAGE_ID_RE = /^[a-zA-Z0-9_-]{1,48}$/;

  /** Draft bank status per account number (synced when detail loads). */
  bankStatusPick: Record<string, string> = {};
  consolidateFrom = '';
  consolidateTo = '';

  ngOnInit(): void {
    this.loadPending();
  }

  setTab(t: AdminTab): void {
    this.tab.set(t);
    this.selectedDetail.set(null);
    if (t === 'pending') {
      this.loadPending();
    } else if (t === 'users') {
      this.searchUsers(0);
    } else if (t === 'transactions') {
      this.loadTx(0);
    } else if (t === 'appointments') {
      this.loadAppointments();
    } else if (t === 'packages') {
      this.loadAccountPackages();
    }
  }

  loadPending(): void {
    this.adminApi.pendingRegistrations().subscribe({
      next: rows => this.pending.set(rows ?? []),
      error: err =>
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }

  searchUsers(page: number): void {
    this.userPageIndex.set(page);
    this.adminApi.searchUsers(this.userSearchQuery, page, 15).subscribe({
      next: p => this.usersPage.set(p),
      error: err =>
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }

  loadUserDetail(u: AdminUserSummary): void {
    this.adminApi.userDetail(u.id).subscribe({
      next: d => this.applyUserDetail(d),
      error: err =>
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }

  private applyUserDetail(d: AdminUserDetail): void {
    this.selectedDetail.set(d);
    const picks: Record<string, string> = {};
    for (const a of d.accounts ?? []) {
      picks[this.accountNumberKey(a)] = a.status;
    }
    this.bankStatusPick = picks;
    this.consolidateFrom = '';
    this.consolidateTo = '';
  }

  /** Normalize account numbers for comparisons (JSON may use number or string). */
  accountNumberKey(a: Account): string {
    return a.accountNumber != null ? String(a.accountNumber) : '';
  }

  /**
   * All of the user’s accounts (admin may consolidate any pair the backend allows).
   * Higher balance first so funded accounts are easy to find.
   */
  consolidateFromOptions(d: AdminUserDetail): Account[] {
    const list = d.accounts ?? [];
    return [...list].sort((a, b) => {
      const ba = Number(a.balance);
      const bb = Number(b.balance);
      const na = Number.isFinite(ba) ? ba : 0;
      const nb = Number.isFinite(bb) ? bb : 0;
      if (nb !== na) {
        return nb - na;
      }
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  }

  consolidateFromDropdownOptions(d: AdminUserDetail): DropdownOption[] {
    return this.consolidateFromOptions(d).map(a => ({
      value: this.accountNumberKey(a),
      label: `${a.name} — ${this.accountNumberKey(a)} (${a.balance} ${a.currency})`
    }));
  }

  consolidateToDropdownOptions(d: AdminUserDetail): DropdownOption[] {
    return this.consolidateToOptionsForKey(d, this.consolidateFrom).map(a => ({
      value: this.accountNumberKey(a),
      label: `${a.name} — ${this.accountNumberKey(a)} (${a.balance} ${a.currency})`
    }));
  }

  /** Destination accounts: same currency as source, excluding source (backend rule). */
  consolidateToOptionsForKey(d: AdminUserDetail, fromKey: string): Account[] {
    if (!fromKey) {
      return [];
    }
    const list = d.accounts ?? [];
    const from = list.find(a => this.accountNumberKey(a) === fromKey);
    if (!from) {
      return [];
    }
    const ck = this.currencyKey(from);
    return list.filter(
      a => this.accountNumberKey(a) !== fromKey && this.currencyKey(a) === ck
    );
  }

  consolidateToDestinationCount(d: AdminUserDetail): number {
    return this.consolidateToOptionsForKey(d, this.consolidateFrom).length;
  }

  currencyKey(a: Account): string {
    if (a.currency == null || a.currency === '') {
      return '';
    }
    return String(a.currency).trim().toUpperCase();
  }

  /**
   * Use the value from ngModelChange so "to" options update in the same turn as "from"
   * (avoids empty destination when the handler ran before two-way binding updated consolidateFrom).
   */
  onConsolidateFromModelChange(fromKey: string | null | undefined): void {
    this.consolidateFrom = fromKey != null && fromKey !== '' ? String(fromKey) : '';
    if (!this.consolidateFrom) {
      this.consolidateTo = '';
      return;
    }
    const d = this.selectedDetail();
    if (!d) {
      this.consolidateTo = '';
      return;
    }
    const allowed = new Set(
      this.consolidateToOptionsForKey(d, this.consolidateFrom).map(a => this.accountNumberKey(a))
    );
    if (!allowed.has(this.consolidateTo)) {
      this.consolidateTo = '';
    }
  }

  runConsolidate(d: AdminUserDetail): void {
    if (!this.consolidateFrom || !this.consolidateTo) {
      return;
    }
    this.adminApi
      .consolidateUserBalances(d.user.id, {
        fromAccountNumber: Number(this.consolidateFrom),
        toAccountNumber: Number(this.consolidateTo)
      })
      .subscribe({
        next: () => {
          this.notification.show('ADMIN.SUCCESS_CONSOLIDATE', 'success');
          this.loadUserDetail(d.user);
        },
        error: err =>
          this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
      });
  }

  saveBankAccountStatus(d: AdminUserDetail, accountNumber: string): void {
    const status = this.bankStatusPick[accountNumber];
    if (!status) {
      return;
    }
    this.adminApi.updateBankAccountStatus(d.user.id, accountNumber, status).subscribe({
      next: () => {
        this.notification.show('ADMIN.SUCCESS_BANK_STATUS', 'success');
        this.loadUserDetail(d.user);
      },
      error: err =>
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }

  approve(id: number): void {
    this.adminApi.approveRegistration(id).subscribe({
      next: () => {
        this.notification.show('ADMIN.SUCCESS_APPROVED', 'success');
        this.loadPending();
      },
      error: err =>
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }

  reject(id: number): void {
    this.adminApi.rejectRegistration(id).subscribe({
      next: () => {
        this.notification.show('ADMIN.SUCCESS_REJECTED', 'success');
        this.loadPending();
      },
      error: err =>
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }

  setStatus(userId: number, accountStatus: string): void {
    this.adminApi.updateUserStatus(userId, accountStatus).subscribe({
      next: () => {
        this.notification.show('ADMIN.SUCCESS_STATUS', 'success');
        const d = this.selectedDetail();
        if (d?.user.id === userId) {
          this.loadUserDetail(d.user);
        }
        this.searchUsers(this.userPageIndex());
      },
      error: err =>
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }

  loadTx(page: number): void {
    this.txPageIndex.set(page);
    this.adminApi.allTransactions(page, 30).subscribe({
      next: p => this.txPage.set(p),
      error: err =>
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }

  loadAppointments(): void {
    this.adminApi.allBookedAppointments().subscribe({
      next: rows => this.appointments.set(rows ?? []),
      error: err =>
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }

  loadAccountPackages(): void {
    this.loadingPackages.set(true);
    this.adminApi.listAccountPackages().subscribe({
      next: rows => {
        this.accountPackages.set(rows ?? []);
        this.loadingPackages.set(false);
      },
      error: err => {
        this.accountPackages.set([]);
        this.loadingPackages.set(false);
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error');
      }
    });
  }

  setPackageActive(p: AccountPackage, active: boolean): void {
    this.adminApi.setAccountPackageActive(p.id, active).subscribe({
      next: () => {
        this.notification.show('ADMIN.SUCCESS_PACKAGE_ACTIVE', 'success');
        this.loadAccountPackages();
      },
      error: err =>
        this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error')
    });
  }

  submitNewPackage(): void {
    const id = this.newPackageId.trim();
    const name = this.newPackageName.trim();
    const monthly = Number(this.newPackageMonthly);
    const tx = Number(this.newPackageTxFee);
    const ex = Number(this.newPackageExFee);
    if (
      !AdminPanelComponent.PACKAGE_ID_RE.test(id) ||
      name.length === 0 ||
      name.length > 50 ||
      !Number.isFinite(monthly) ||
      !Number.isFinite(tx) ||
      !Number.isFinite(ex) ||
      monthly < 0 ||
      tx < 0 ||
      ex < 0
    ) {
      this.notification.show('ADMIN.PACKAGES_VALIDATION', 'error');
      return;
    }
    this.savingPackage.set(true);
    this.adminApi
      .createAccountPackage({
        id,
        name,
        currency: this.newPackageCurrencyFixed,
        type: this.newPackageType,
        monthlyPrice: monthly,
        transactionFee: tx,
        exchangeFee: ex
      })
      .subscribe({
        next: () => {
          this.savingPackage.set(false);
          this.notification.show('ADMIN.SUCCESS_PACKAGE_CREATED', 'success');
          this.newPackageId = '';
          this.newPackageName = '';
          this.newPackageType = 'CURRENT';
          this.newPackageMonthly = 0;
          this.newPackageTxFee = 0;
          this.newPackageExFee = 0;
          this.loadAccountPackages();
        },
        error: err => {
          this.savingPackage.set(false);
          this.notification.show(err?.error?.messageKey ?? 'UNKNOWN_ERROR', 'error');
        }
      });
  }

  displayName(u: AdminUserSummary): string {
    return `${u.foreName ?? ''} ${u.surName ?? ''}`.trim() || u.email;
  }
}
