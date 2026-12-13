import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '../../../pipes/translate-pipe';
import { BankCard, CardBrand, CardType } from '../../../models/BankCard';
import { BankCardCreateRequestDto, BankCardService } from '../../../services/bank-card/bank-card';
import { NotificationService } from '../../../services/notification/notification';
import { notifyRestrictedAccountIfNeeded } from '../../../utils/restricted-account-error';

@Component({
  selector: 'app-create-bank-card',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslatePipe],
  templateUrl: './create-bank-card.html',
  styleUrls: ['./create-bank-card.scss']
})
export class CreateBankCardComponent {
  @Input({ required: true }) accountNumber!: number;
  @Output() cardCreated = new EventEmitter<BankCard>();

  private fb = inject(FormBuilder);
  private bankCardService = inject(BankCardService);
  private notification = inject(NotificationService);

  readonly brandOptions: CardBrand[] = ['VISA', 'MASTERCARD'];
  readonly typeOptions: CardType[] = ['DEBIT', 'CREDIT'];

  isSubmitting = signal(false);
  errorMessage = signal('');
  createdCard = signal<BankCard | null>(null);

  form = this.fb.group({
    brand: ['VISA', [Validators.required]],
    cardType: ['DEBIT', [Validators.required]],
    cardName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(32)]]
  });

  submit(): void {
    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }

    const request: BankCardCreateRequestDto = {
      brand: this.form.value.brand as CardBrand,
      cardType: this.form.value.cardType as CardType,
      cardName: String(this.form.value.cardName ?? '').trim()
    };

    this.isSubmitting.set(true);
    this.errorMessage.set('');

    this.bankCardService.createCard(this.accountNumber, request).subscribe({
      next: (card) => {
        this.createdCard.set(card);
        this.cardCreated.emit(card);
        this.form.patchValue({ cardName: '' });
        this.isSubmitting.set(false);
      },
      error: (error) => {
        this.isSubmitting.set(false);
        if (notifyRestrictedAccountIfNeeded(error, this.notification)) {
          this.errorMessage.set('');
          return;
        }
        this.errorMessage.set(error?.error?.messageKey ?? 'UNKNOWN_ERROR');
      }
    });
  }

  resetResult(): void {
    this.createdCard.set(null);
  }
}

export const CREATE_BANK_CARD_FEATURE = true;

