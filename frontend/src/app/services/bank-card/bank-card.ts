import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { BankCard, CardBrand, CardType } from '../../models/BankCard';

export interface BankCardCreateRequestDto {
  brand: CardBrand;
  cardType: CardType;
  cardName: string;
}

@Injectable({
  providedIn: 'root'
})
export class BankCardService {
  private http = inject(HttpClient);
  private apiUrl = '/api/accounts';

  getCards(accountNumber: string | number | null): Observable<BankCard[]> {
    return this.http.get<BankCard[]>(`${this.apiUrl}/${accountNumber}/cards`);
  }

  createCard(accountNumber: string | number | null, request: BankCardCreateRequestDto): Observable<BankCard> {
    return this.http.post<BankCard>(`${this.apiUrl}/${accountNumber}/cards`, request);
  }
}

