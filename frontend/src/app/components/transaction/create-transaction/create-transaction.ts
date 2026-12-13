import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Account } from '../../../models/Account';
import {
  TransactionCreateRequestDto,
  TransactionResponseDto,
  TransactionService
} from '../../../services/transaction/transaction';
import { AccountService } from '../../../services/account/account';
import { NotificationService } from '../../../services/notification/notification';
import { TranslationService } from '../../../services/translation/translation';
import {TranslatePipe} from '../../../pipes/translate-pipe';
import { CustomDropdownComponent, DropdownOption } from '../../common/custom-dropdown/custom-dropdown';

@Component({
  selector: 'app-create-transaction',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslatePipe, CustomDropdownComponent],
  templateUrl: './create-transaction.html',
  styleUrls: ['./create-transaction.scss']
})
export class CreateTransactionComponent implements OnInit {
  @Input() preselectedFromAccountId: number | null = null;
  /** Set when opening transfer from a savings account details page: own-account dropdown, no recipient name, default reference. */
  @Input() savingsAccountDetailsMode = false;
  @Output() transactionCreated = new EventEmitter<TransactionResponseDto>();
  @Output() cancelled = new EventEmitter<void>();

  ownAccounts = signal<Account[]>([]);
  isLoadingAccounts = signal(true);
  isSubmitting = signal(false);
  private fromAccountSelection = signal<string>('');
  /** Sikertelen küldés után ugyanaz a kérés ugyanazzal a kulccsal megy újra; módosított kérés újat kap. */
  private pending: { body: string; key: string } | null = null;

  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);
  private accountService = inject(AccountService);
  private transactionService = inject(TransactionService);
  private notificationService = inject(NotificationService);
  private translation = inject(TranslationService);

  transferForm = this.fb.group({
    fromAccountId: ['', [Validators.required]],
    toAccountId: ['', [Validators.required]],
    recipientName: ['', [Validators.maxLength(50)]],
    value: ['', [Validators.required, Validators.min(0.01)]],
    description: [''],
    saveContact: [false]
  });

  ngOnInit(): void {
    this.transferForm
      .get('fromAccountId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(value => {
        this.fromAccountSelection.set(value != null ? String(value) : '');
        const fromNum = this.parseAccountNumber(value);
        const toNum = this.parseAccountNumber(this.transferForm.get('toAccountId')?.value);
        if (fromNum != null && toNum != null && fromNum === toNum) {
          this.transferForm.patchValue({ toAccountId: '' }, { emitEvent: false });
        }
      });

    this.accountService.getMyAccounts().subscribe({
      next: accounts => {
        this.ownAccounts.set(accounts);
        this.isLoadingAccounts.set(false);

        const defaultSource = this.preselectedFromAccountId ?? Number(accounts[0]?.accountNumber);
        if (!Number.isNaN(defaultSource)) {
          const id = String(defaultSource);
          this.transferForm.patchValue({
            fromAccountId: id,
            ...(this.savingsAccountDetailsMode
              ? { description: this.savingsDefaultReference() }
              : {})
          });
          this.fromAccountSelection.set(id);

          if (this.savingsAccountDetailsMode) {
            this.transferForm.get('fromAccountId')?.disable({ emitEvent: false });
          }
        }
      },
      error: err => {
        console.error('[failed to load own accounts for transfer]', err);
        this.isLoadingAccounts.set(false);
      }
    });
  }

  private savingsDefaultReference(): string {
    return this.translation.translate('TRANSACTION.SAVINGS_DEFAULT_REFERENCE');
  }

  /** Disabled source control must not block submit; savings flow only needs destination + amount. */
  canSubmit(): boolean {
    if (this.isSubmitting()) {
      return false;
    }

    const raw = this.transferForm.getRawValue();
    const fromOk = this.parseAccountNumber(raw.fromAccountId) != null;
    const toOk = this.parseAccountNumber(raw.toAccountId) != null;
    const val = Number(raw.value);
    const valOk = Number.isFinite(val) && val >= 0.01;

    if (!fromOk || !toOk || !valOk) {
      return false;
    }

    if (this.savingsAccountDetailsMode) {
      return true;
    }

    return this.transferForm.valid;
  }

  submit(): void {
    if (!this.canSubmit()) {
      this.transferForm.markAllAsTouched();
      return;
    }

    const raw = this.transferForm.getRawValue();
    const fromAccountId = this.parseAccountNumber(raw.fromAccountId);
    const toAccountId = this.parseAccountNumber(raw.toAccountId);

    if (fromAccountId == null || toAccountId == null) {
      this.notificationService.show('TRANSACTION.WARNING.INVALID_ACCOUNT_NUMBER', 'error');
      return;
    }

    const sourceAccount = this.ownAccounts().find(
      a => this.parseAccountNumber(a.accountNumber) === fromAccountId
    );
    if ((sourceAccount?.type ?? '').toUpperCase() === 'SAVINGS' && !this.isOwnAccountNumber(toAccountId)) {
      this.notificationService.show('TRANSACTION.WARNING.SAVINGS_TRANSFER_FORBIDDEN', 'error');
      return;
    }

    const description = this.savingsAccountDetailsMode
      ? this.savingsDefaultReference()
      : raw.description?.trim() || null;
    const recipientName = this.savingsAccountDetailsMode
      ? null
      : raw.recipientName?.trim() || null;

    const request: TransactionCreateRequestDto = {
      fromAccountId,
      toAccountId,
      value: Number(raw.value),
      description,
      recipientName,
      saveContact: this.savingsAccountDetailsMode ? false : !!raw.saveContact
    };

    const body = JSON.stringify(request);
    if (this.pending?.body !== body) {
      this.pending = { body, key: crypto.randomUUID() };
    }

    this.isSubmitting.set(true);
    this.transactionService.createTransaction(request, this.pending.key).subscribe({
      next: (transaction: TransactionResponseDto | undefined) => {
        this.notificationService.show("TRANSACTION.SUCCESS", 'success');
        this.isSubmitting.set(false);
        this.pending = null;
        this.transferForm.patchValue({
          toAccountId: '',
          recipientName: '',
          value: '',
          saveContact: false,
          description: this.savingsAccountDetailsMode
            ? this.savingsDefaultReference()
            : ''
        });
        this.transactionCreated.emit(transaction);
      },
      error: (err: any) => {
        const messageKey = err?.error?.messageKey ?? 'GLOBAL.WARNING.UNKNOWN_ERROR';
        this.notificationService.show(messageKey, 'error');
        this.isSubmitting.set(false);
      }
    });
  }

  private parseAccountNumber(value: string | number | null | undefined): number | null {
    if (value == null) {
      return null;
    }

    const str = String(value).trim();
    if (!str) {
      return null;
    }

    const digits = str.replace(/\D/g, '');
    if (!digits) {
      return null;
    }

    const parsed = parseInt(digits, 10);
    return Number.isFinite(parsed) ? parsed : null;
  }

  close(): void {
    this.cancelled.emit();
  }

  selectedFromAccount = computed(() => {
    const id = this.fromAccountSelection().trim();
    return this.ownAccounts().find(account => String(account.accountNumber).trim() === id);
  });

  savingsSourceSelected = computed(() => {
    const t = this.selectedFromAccount()?.type;
    return (t ?? '').toUpperCase() === 'SAVINGS';
  });

  /** Destination accounts: all accounts you own except the selected source. */
  destinationAccounts = computed(() => {
    const fromId = this.fromAccountSelection().trim();
    return this.ownAccounts().filter(
      account => String(account.accountNumber).trim() !== fromId
    );
  });

  fromAccountDropdownOptions = computed<DropdownOption[]>(() =>
    this.ownAccounts().map(account => ({
      value: String(account.accountNumber),
      label: `${account.name} (${account.accountNumber}) - ${account.currency}`
    }))
  );

  toAccountDropdownOptions = computed<DropdownOption[]>(() =>
    this.destinationAccounts().map(account => ({
      value: String(account.accountNumber),
      label: `${account.name} (${account.accountNumber}) - ${account.currency}`
    }))
  );

  private isOwnAccountNumber(accountNumber: number): boolean {
    return this.ownAccounts().some(a => this.parseAccountNumber(a.accountNumber) === accountNumber);
  }
}

