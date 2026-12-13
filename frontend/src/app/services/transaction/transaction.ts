import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface TransactionResponseDto {
  id: number;
  value: number;
  transactionFee: number;
  conversionFee?: number | null;
  currency: string;
  fromAccountId: number;
  fromAccountName: string;
  toAccountId: number;
  toAccountName: string;
  description?: string | null;
  direction: string;
  date: string;
}

export interface TransactionCreateRequestDto {
  fromAccountId: number;
  toAccountId: number;
  value: number;
  description?: string | null;
  recipientName?: string | null;
  saveContact?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class TransactionService {
  private http = inject(HttpClient);
  private apiUrl = '/api/transactions';

  getAllTransactions(accountNumber?: number): Observable<TransactionResponseDto[]> {
    const params = this.buildParams(accountNumber);
    return this.http.get<TransactionResponseDto[]>(`${this.apiUrl}/meAll`, { params });
  }


  /** Ugyanazzal a kulccsal megismételt kérés nem terhel kétszer. */
  createTransaction(
    request: TransactionCreateRequestDto,
    idempotencyKey: string
  ): Observable<TransactionResponseDto> {
    return this.http.post<TransactionResponseDto>(this.apiUrl, request, {
      headers: { 'Idempotency-Key': idempotencyKey }
    });
  }

  private buildParams(accountNumber?: number): HttpParams {
    if (accountNumber == null || Number.isNaN(accountNumber)) {
      return new HttpParams();
    }

    return new HttpParams().set('accountNumber', String(accountNumber));
  }
}
