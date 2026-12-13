export type CardBrand = 'VISA' | 'MASTERCARD';
export type CardType = 'DEBIT' | 'CREDIT';

export interface BankCard {
  id: number;
  accountNumber: number;
  cardName: string;
  cardBrand: CardBrand;
  cardType: CardType;
  cardNumber?: string | null;
  cardNumberMasked: string;
  expirationDate: string;
  securityCode?: string | null;
  createdAt: string;
}

