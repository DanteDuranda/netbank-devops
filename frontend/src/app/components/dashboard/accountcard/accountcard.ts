import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Account } from '../../../models/Account';
import {TranslatePipe} from '../../../pipes/translate-pipe';
import {Router} from '@angular/router';
import {AccountNumberPipe} from '../../../pipes/account-number.pipe';
@Component({
  selector: 'app-account-card',
  standalone: true,
  imports: [CommonModule, TranslatePipe, AccountNumberPipe],
  templateUrl: './accountcard.html',
  styleUrl: './accountcard.scss',
})
export class AccountCardComponent {
  @Input({ required: true }) account!: Account;

  constructor(private router: Router) {
  }

  get formattedBalance(): string {
    return new Intl.NumberFormat('hu-HU', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(this.account.balance);
  }

  get statusLabel(): string {
    switch (this.account.status) {
      case 'ACTIVE':
        return 'ACCOUNT_CARD.STATUS_ACTIVE';
      case 'BLOCKED':
        return 'ACCOUNT_CARD.STATUS_BLOCKED';
      case 'INACTIVE':
        return 'ACCOUNT_CARD.STATUS_INACTIVE';
      default:
        return '';
    }
  }

  get typeLabel(): string {
    switch (this.account.type) {
      case 'CURRENT':
        return 'ACCOUNT_CARD.TYPE_CURRENT';
      case 'SAVINGS':
        return 'ACCOUNT_CARD.TYPE_SAVINGS';
      case 'SECURITIES':
        return 'ACCOUNT_CARD.TYPE_SECURITIES';
      default:
        return ''; // exception durranhatna itt
    }
  }

  protected navigate(event: MouseEvent) {
    event.stopPropagation(); // ne hittesteljen parentre
    this.router.navigate([`/account/${this.account.accountNumber}`]);
  }
}
