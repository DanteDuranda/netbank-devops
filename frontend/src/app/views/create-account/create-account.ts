import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe } from '../../pipes/translate-pipe';
import { AccountPackage } from '../../models/AccountPackage';
import { AccountCreateRequestDto, AccountService } from '../../services/account/account';
import { AccountPackageService } from '../../services/account-package/account-package';
import { CustomDropdownComponent, DropdownOption } from '../../components/common/custom-dropdown/custom-dropdown';
import { TranslationService } from '../../services/translation/translation';
import { NotificationService } from '../../services/notification/notification';
import { notifyRestrictedAccountIfNeeded } from '../../utils/restricted-account-error';

@Component({
  selector: 'app-create-account',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslatePipe, CustomDropdownComponent],
  templateUrl: './create-account.html',
  styleUrls: ['./create-account.scss']
})
export class CreateAccountComponent implements OnInit {
  readonly currencyOptions: DropdownOption[] = [
    { label: 'HUF', value: 'HUF' },
    { label: 'EUR', value: 'EUR' },
    { label: 'USD', value: 'USD' }
  ];

  accountTypeDropdownOptions: DropdownOption[] = [];

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private accountService = inject(AccountService);
  private accountPackageService = inject(AccountPackageService);
  private translation = inject(TranslationService);
  private notification = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);

  /** Packages from API (CURRENT and SAVINGS only; securities excluded). */
  allPackages: AccountPackage[] = [];
  isLoadingPackages = true;
  packageLoadError = '';

  form = this.fb.group({
    accountType: ['CURRENT', [Validators.required]],
    packageId: ['', [Validators.required]],
    currency: ['HUF', [Validators.required]],
    accountName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(48)]]
  });

  isSubmitting = false;
  errorMessage = '';

  ngOnInit(): void {
    this.rebuildAccountTypeOptions();
    this.form.get('accountType')!.valueChanges.subscribe(() => {
      this.syncPackageSelectionToFiltered();
      try {
        this.cdr.detectChanges();
      } catch {
        /* noop */
      }
    });
    this.loadPackages();
  }

  private rebuildAccountTypeOptions(): void {
    this.accountTypeDropdownOptions = [
      { label: this.translation.translate('ACCOUNT_CREATE.ACCOUNT_TYPE_CURRENT'), value: 'CURRENT' },
      { label: this.translation.translate('ACCOUNT_CREATE.ACCOUNT_TYPE_SAVINGS'), value: 'SAVINGS' }
    ];
  }

  get filteredPackages(): AccountPackage[] {
    const wanted = String(this.form.get('accountType')?.value ?? 'CURRENT').toUpperCase();
    return this.allPackages.filter(
      (p) => String(p.type ?? '').toUpperCase() === wanted
    );
  }

  /** Clears or replaces package selection when account type changes or packages load. */
  private syncPackageSelectionToFiltered(): void {
    const filtered = this.filteredPackages;
    const currentId = this.form.value.packageId;
    const stillValid = filtered.some((p) => p.id === currentId);

    if (stillValid) {
      return;
    }

    const nextPackageId = filtered.length === 1 ? filtered[0].id : '';
    let patch: { packageId: string; currency?: string } = { packageId: nextPackageId };

    if (filtered.length > 0 && (!this.form.value.currency || !filtered.some((p) => p.currency === this.form.value.currency))) {
      patch = { ...patch, currency: filtered[0].currency };
    }

    this.form.patchValue(patch, { emitEvent: false });
  }

  private loadPackages(): void {
    this.isLoadingPackages = true;
    this.packageLoadError = '';

    this.accountPackageService.getPackages().subscribe({
      next: (packages) => {
        this.allPackages = (packages ?? []).filter((p) => {
          const t = String(p.type ?? '').toUpperCase();
          return t === 'CURRENT' || t === 'SAVINGS';
        });
        this.isLoadingPackages = false;

        this.syncPackageSelectionToFiltered();

        // ensure change detection runs after async packages load
        try {
          this.cdr.detectChanges();
        } catch {
          /* noop */
        }
      },
      error: () => {
        this.allPackages = [];
        this.isLoadingPackages = false;
        this.packageLoadError = 'ACCOUNT_CREATE.ERROR.LOAD_PACKAGES';
        try {
          this.cdr.detectChanges();
        } catch {
          /* noop */
        }
      }
    });
  }

  submit(): void {
    if (this.form.invalid || this.isSubmitting || this.isLoadingPackages) {
      this.form.markAllAsTouched();
      return;
    }

    const selectedPackage = this.filteredPackages.find(pkg => pkg.id === this.form.value.packageId);
    if (!selectedPackage) {
      this.errorMessage = 'ACCOUNT_CREATE.ERROR.SELECT_PACKAGE';
      return;
    }

    const request: AccountCreateRequestDto = {
      packageId: selectedPackage.id,
      accountName: String(this.form.value.accountName ?? '').trim(),
      currency: String(this.form.value.currency ?? '').trim().toUpperCase()
    };

    this.isSubmitting = true;
    this.errorMessage = '';

    this.accountService.createAccount(request).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.router.navigate(['/accounts']);
      },
      error: (error) => {
        this.isSubmitting = false;
        if (notifyRestrictedAccountIfNeeded(error, this.notification)) {
          return;
        }
        this.errorMessage = error?.error?.messageKey ?? 'UNKNOWN_ERROR';
      }
    });
  }

  cancel(): void {
    this.router.navigate(['/accounts']);
  }
}

