import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {Account} from '../../models/Account';

export interface AccountCreateRequestDto {
  packageId: string;
  accountName: string;
  currency: string;
}

@Injectable({
  providedIn: 'root'
})
export class AccountService {
  private http = inject(HttpClient);
  private apiUrl = '/api/accounts';

  getMyAccounts(): Observable<Account[]> {
    return this.http.get<Account[]>(`${this.apiUrl}/me`);
  }

  createAccount(request: AccountCreateRequestDto): Observable<Account> {
    return this.http.post<Account>(this.apiUrl, request);
  }

  getAccountDetailedInfo(accountNumber: string | null): Observable<Account> {
    return this.http.get<Account>(`${this.apiUrl}/detailed/${accountNumber}`);
  }

  markAccountAsInactive(accountNumber: string | null): Observable<void> {
    return this.http.patch<void>(
      `${this.apiUrl}/${accountNumber}/deactivate`,
      {}
    );
  }
}

