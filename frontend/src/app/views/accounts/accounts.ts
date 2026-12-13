import {Component, computed, inject, OnInit, signal} from '@angular/core';
import { CommonModule } from '@angular/common';
import {AccountCardComponent} from '../../components/dashboard/accountcard/accountcard';
import {Account} from '../../models/Account';
import {TranslatePipe} from '../../pipes/translate-pipe';
import {AccountService} from '../../services/account/account';
import {Router} from '@angular/router';

export interface CurrencyBalanceRow {
  currency: string;
  total: number;
  formatted: string;
}

const CURRENCY_DISPLAY_ORDER = ['HUF', 'EUR', 'USD'];

function formatBalanceForCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('hu-HU', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  } catch {
    return `${new Intl.NumberFormat('hu-HU', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount)} ${currency}`;
  }
}

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [CommonModule, AccountCardComponent, TranslatePipe],
  templateUrl: './accounts.html',
  styleUrl: './accounts.scss',
  // Opcionális, de ajánlott:
  // changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccountsComponent implements OnInit {
  private accountService = inject(AccountService);
  private router = inject(Router);

  // 1. Definiáljuk a Signalokat
  accounts = signal<Account[]>([]);
  isLoading = signal(false);
  errorMessage = signal('');

  /** One row per currency that appears on any account (HUF, EUR, USD, …). */
  currencyBalanceRows = computed((): CurrencyBalanceRow[] => {
    const totals = new Map<string, number>();
    for (const account of this.accounts()) {
      const code = (account.currency ?? '').trim().toUpperCase();
      if (!code) {
        continue;
      }
      totals.set(code, (totals.get(code) ?? 0) + account.balance);
    }

    const currencies = Array.from(totals.keys());
    currencies.sort((a, b) => {
      const ia = CURRENCY_DISPLAY_ORDER.indexOf(a);
      const ib = CURRENCY_DISPLAY_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) {
        return ia - ib;
      }
      if (ia !== -1) {
        return -1;
      }
      if (ib !== -1) {
        return 1;
      }
      return a.localeCompare(b);
    });

    return currencies.map((currency) => ({
      currency,
      total: totals.get(currency)!,
      formatted: formatBalanceForCurrency(totals.get(currency)!, currency)
    }));
  });

  ngOnInit(): void {
    this.loadAccounts();
  }

  loadAccounts(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.accountService.getMyAccounts().subscribe({
      next: (data) => {
        this.accounts.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('nem sikerult betolteni a szamlakat halo');
        this.isLoading.set(false);
      }
    });
  }

  createAccount(): void {
    this.router.navigate(['/accounts/create']);
  }
}
