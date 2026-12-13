import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Account } from '../../models/Account';
import { AccountPackage } from '../../models/AccountPackage';
import { AppointmentDto } from '../appointments/appointments';
import { DebtRequestResponseDto } from '../debt-request/debt-request';
import { TransactionResponseDto } from '../transaction/transaction';

export interface AdminUserDebtRequestRow {
  request: DebtRequestResponseDto;
  perspective: 'OUTGOING' | 'INCOMING';
}

export interface AdminUserSummary {
  id: number;
  email: string;
  username: string;
  foreName: string;
  surName: string;
  role: string;
  accountStatus: string;
  phoneNumber: string | null;
  createdAt: string | null;
}

export interface AdminUserDetail {
  user: AdminUserSummary;
  accounts: Account[];
  appointments: AppointmentDto[];
  recentTransactions: TransactionResponseDto[];
  /** Payment (debt) requests where this user is requester or recipient */
  debtRequests?: AdminUserDebtRequestRow[];
}

export interface AdminAccountPackageCreateBody {
  id: string;
  name: string;
  currency: string;
  type: string;
  monthlyPrice: number;
  transactionFee: number;
  exchangeFee: number;
}

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private http = inject(HttpClient);
  private base = '/api/admin';

  pendingRegistrations(): Observable<AdminUserSummary[]> {
    return this.http.get<AdminUserSummary[]>(`${this.base}/registrations/pending`);
  }

  approveRegistration(userId: number): Observable<void> {
    return this.http.post<void>(`${this.base}/registrations/${userId}/approve`, {});
  }

  rejectRegistration(userId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/registrations/${userId}`);
  }

  searchUsers(q: string, page: number, size: number): Observable<SpringPage<AdminUserSummary>> {
    let params = new HttpParams().set('page', String(page)).set('size', String(size));
    if (q?.trim()) {
      params = params.set('q', q.trim());
    }
    return this.http.get<SpringPage<AdminUserSummary>>(`${this.base}/users`, { params });
  }

  userDetail(userId: number): Observable<AdminUserDetail> {
    return this.http.get<AdminUserDetail>(`${this.base}/users/${userId}`);
  }

  updateUserStatus(userId: number, accountStatus: string): Observable<void> {
    return  this.http.patch<void>(`${this.base}/users/${userId}/status`, { accountStatus });
  }

  allTransactions(page: number, size: number): Observable<SpringPage<TransactionResponseDto>> {
    const params = new HttpParams().set('page', String(page)).set('size', String(size));
    return this.http.get<SpringPage<TransactionResponseDto>>(`${this.base}/transactions`, { params });
  }

  allBookedAppointments(): Observable<AppointmentDto[]> {
    return this.http.get<AppointmentDto[]>(`${this.base}/appointments`);
  }

  consolidateUserBalances(
    userId: number,
    body: { fromAccountNumber: number; toAccountNumber: number }
  ): Observable<TransactionResponseDto> {
    return this.http.post<TransactionResponseDto>(
      `${this.base}/users/${userId}/accounts/consolidate`,
      body
    );
  }

  updateBankAccountStatus(userId: number, accountNumber: string, status: string): Observable<Account> {
    const n = Number(accountNumber);
    return this.http.patch<Account>(`${this.base}/users/${userId}/accounts/${n}/bank-status`, { status });
  }

  createAccountPackage(body: AdminAccountPackageCreateBody): Observable<AccountPackage> {
    return this.http.post<AccountPackage>(`${this.base}/account-packages`, body);
  }

  listAccountPackages(): Observable<AccountPackage[]> {
    return this.http.get<AccountPackage[]>(`${this.base}/account-packages`);
  }

  setAccountPackageActive(packageId: string, active: boolean): Observable<AccountPackage> {
    const id = encodeURIComponent(packageId);
    return this.http.patch<AccountPackage>(`${this.base}/account-packages/${id}/active`, { active });
  }
}
