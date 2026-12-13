import { Component, Input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { BankCard } from '../../../models/BankCard';

@Component({
  selector: 'app-bank-card',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './bank-card.html',
  styleUrls: ['./bank-card.css']
})
export class BankCardComponent {
  @Input({ required: true }) card!: BankCard;

  flipped = false;
  showFullNumber = false;

  toggleFlip(): void {
    this.flipped = !this.flipped;
  }

  toggleNumber(event: Event): void {
    event.stopPropagation();
    this.showFullNumber = !this.showFullNumber;
  }

  formatCardNumber(num: string | null | undefined): string {
    if (!num) return '';

    if (!this.showFullNumber)
      return num;

    return num.replace(/(.{4})/g, '$1 ').trim();
  }
}
