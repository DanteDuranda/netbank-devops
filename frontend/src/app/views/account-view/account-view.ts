import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Account } from '../../models/Account';
import { AccountPackage } from '../../models/AccountPackage';
import { BankCard } from '../../models/BankCard';
import { AccountService } from '../../services/account/account';
import { BankCardService } from '../../services/bank-card';
import { TransactionService, TransactionResponseDto } from '../../services/transaction/transaction';
import { CreateTransactionComponent } from '../../components/transaction/create-transaction/create-transaction';
import { CreateBankCardComponent } from '../../components/bank-card/create-bank-card/create-bank-card';
import {TranslatePipe} from '../../pipes/translate-pipe';
import { NotificationService } from '../../services/notification/notification';
import {AccountNumberPipe} from '../../pipes/account-number.pipe';
import { AccountPackageService } from '../../services/account-package/account-package';
import {BankCardComponent} from '../../components/bank-card/bank-card/bank-card';

@Component({
  selector: 'app-account-view',
  standalone: true,
  imports: [CommonModule, DatePipe, TranslatePipe, AccountNumberPipe, CreateTransactionComponent, CreateBankCardComponent, BankCardComponent],
  templateUrl: './account-view.html',
  styleUrls: ['./account-view.scss']
})
export class AccountViewComponent implements OnInit {
  account = signal<Account | null>(null);
  accountPackage = signal<AccountPackage | null>(null);
  cards = signal<BankCard[]>([]);
  isLoading = signal(true);
  isLoadingCards = signal(false);
  transactions = signal<TransactionResponseDto[]>([]);
  isLoadingTransactions = signal(false);
  hasOutgoing = signal(false);
  showTransactions = signal(false);
  showTransferForm = signal(false);
  showCards = signal(false);

  private accountService = inject(AccountService);
  private accountPackageService = inject(AccountPackageService);
  private bankCardService = inject(BankCardService);
  private transactionService = inject(TransactionService);
  private route = inject(ActivatedRoute);
  private notificationService = inject(NotificationService);

  private closeFeaturePanels(): void {
    this.showTransactions.set(false);
    this.showTransferForm.set(false);
    this.showCards.set(false);
  }

  private scrollPanelIntoViewAfterRender(panelId: string): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const panel = document.getElementById(panelId);

        if (panel) {
          panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  ngOnInit(): void {
    const accountNumber = this.route.snapshot.paramMap.get('accountNumber');

    if (!accountNumber) {
      console.error('[missing accountNumber route param]');
      this.isLoading.set(false);
      return;
    }

    this.accountService.getAccountDetailedInfo(accountNumber).subscribe({
      next: (account) => {
        this.account.set(account);
        this.loadPackageDetails(account);
        this.isLoading.set(false);
      },
      error: () => {
        console.error('[failed to load account details]');
        this.isLoading.set(false);
      }
    });
  }

  private loadPackageDetails(account: Account): void {
    if (!account.packageId) {
      this.accountPackage.set(null);
      return;
    }

    this.accountPackageService.getPackages().subscribe({
      next: (packages) => {
        this.accountPackage.set(packages.find(pkg => pkg.id === account.packageId) ?? null);
      },
      error: () => {
        this.accountPackage.set(null);
      }
    });
  }

  toggleMoneyFlow(): void {
    const nextValue = !this.showTransactions();
    this.closeFeaturePanels();
    this.showTransactions.set(nextValue);

    if (nextValue && this.transactions().length === 0) {
      this.loadTransactions();
    }

    if (nextValue) {
      this.scrollPanelIntoViewAfterRender('transactionsPanel');
    }
  }

  toggleTransferForm(): void {
    const nextValue = !this.showTransferForm();
    this.closeFeaturePanels();
    this.showTransferForm.set(nextValue);

    if (nextValue) {
      this.scrollPanelIntoViewAfterRender('transferPanel');
    }
  }

  toggleCards(): void {
    const nextValue = !this.showCards();
    this.closeFeaturePanels();
    this.showCards.set(nextValue);

    if (nextValue && this.cards().length === 0) {
      this.loadCards();
    }

    if (nextValue) {
      this.scrollPanelIntoViewAfterRender('cardsPanel');
    }
  }

  closeTransferForm(): void {
    this.showTransferForm.set(false);
  }

  get currentAccountNumber(): number | null {
    const accountNumber = this.account()?.accountNumber;
    return accountNumber ? Number(accountNumber) : null;
  }

  handleTransactionCreated(): void {
    this.closeFeaturePanels();
    this.showTransactions.set(true);
    // reload transactions
    this.loadTransactions();

    // also refresh the account details so the balance
    const accNum = this.account()?.accountNumber;
    if (accNum) {
      this.accountService.getAccountDetailedInfo(String(accNum)).subscribe({
        next: (account) => {
          this.account.set(account);
          this.loadPackageDetails(account);
        },
        error: () => {
          console.error('[failed to refresh account details after transaction]');
        }
      });
    }
  }

  handleCardCreated(): void {
    this.closeFeaturePanels();
    this.showCards.set(true);
    this.loadCards();
  }

  private loadTransactions(): void {
    this.isLoadingTransactions.set(true);
    const accountNumber = Number(this.account()?.accountNumber);

    this.transactionService.getAllTransactions(accountNumber).subscribe({
      next: (transactions) => {
        this.transactions.set(transactions);
        this.hasOutgoing.set(transactions.some(t => t.direction === 'OUT'));
        this.isLoadingTransactions.set(false);
      },
      error: () => {
        console.error('[failed to load transactions]');
        this.isLoadingTransactions.set(false);
      }
    });
  }

  private loadCards(): void {
    this.isLoadingCards.set(true);
    const accountNumber = Number(this.account()?.accountNumber);

    this.bankCardService.getCards(accountNumber).subscribe({
      next: (cards: BankCard[]) => {
        this.cards.set(cards);
        this.isLoadingCards.set(false);
      },
      error: () => {
        console.error('[failed to load cards]');
        this.isLoadingCards.set(false);
      }
    });
  }

  get statusClass(): string {
    return this.account()?.status?.toLowerCase() ?? '';
  }

  get statusLabel(): string {
    switch (this.account()?.status) {
      case 'ACTIVE':
        return 'Active';
      case 'BLOCKED':
        return 'Blocked';
      case 'INACTIVE':
        return 'Inactive';
      default:
        return 'Unknown';
    }
  }

  get typeLabel(): string {
    switch (this.account()?.type) {
      case 'CURRENT':
        return 'ACCOUNT_CARD.TYPE_CURRENT';
      case 'SAVINGS':
        return 'ACCOUNT_CARD.TYPE_SAVINGS';
      case 'SECURITIES':
        return 'ACCOUNT_CARD.TYPE_SECURITIES';
      default:
        return '';
    }
  }

  get isCardLimitReached(): boolean {
    return this.cards().length >= 3;
  }

  formatBalance(balance: number, currency: string): string {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(balance);
    } catch {
      return `${balance.toFixed(2)} ${currency}`;
    }
  }

  /** Treat as savings when API sends any casing (e.g. SAVINGS vs Savings). */
  isSavingsAccount(acc: Account | null | undefined): boolean {
    return (acc?.type ?? '').toUpperCase() === 'SAVINGS';
  }

  deactivateAccount(): void {
    const acc = this.account();

    if (!acc)
      return;

    const confirmed = confirm(
      'Are you sure you want to deactivate this account?'
    );

    if (!confirmed)
      return;

    this.accountService.markAccountAsInactive(acc.accountNumber).subscribe({
      next: () => {
        this.account.update(account =>
          account
            ? { ...account, status: 'INACTIVE' }
            : null
        );
        this.notificationService.show("ACCOUNT_DETAILS.SUCCESS.DEACTIVATION", 'success');
      },
      error: () => {
        this.notificationService.show("ACCOUNT_DETAILS.ERROR.NON_ZERO_BALANCE", 'error');
      }
    });
  }
}
