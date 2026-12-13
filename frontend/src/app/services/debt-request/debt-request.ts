import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface DebtRequestCreateRequestDto {
  recipientEmail: string;
  requesterAccountId: number;
  amount: number;
  currency: 'HUF' | 'EUR' | 'USD';
  description?: string | null;
}

export interface DebtRequestResponseDto {
  id: number;
  requesterName: string;
  requesterEmail: string;
  recipientName: string;
  recipientEmail: string;
  amount: number;
  currency: string;
  description?: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  createdAt: string;
  respondedAt?: string | null;
  acceptedTransactionId?: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class DebtRequestService {
  private http = inject(HttpClient);
  private apiUrl = '/api/debt-requests';

  create(request: DebtRequestCreateRequestDto): Observable<DebtRequestResponseDto> {
    return this.http.post<DebtRequestResponseDto>(this.apiUrl, request);
  }

  incoming(): Observable<DebtRequestResponseDto[]> {
    return this.http.get<DebtRequestResponseDto[]>(`${this.apiUrl}/incoming`);
  }

  outgoing(): Observable<DebtRequestResponseDto[]> {
    return this.http.get<DebtRequestResponseDto[]>(`${this.apiUrl}/outgoing`);
  }

  accept(id: number): Observable<DebtRequestResponseDto> {
    return this.http.post<DebtRequestResponseDto>(`${this.apiUrl}/${id}/accept`, {});
  }

  decline(id: number): Observable<DebtRequestResponseDto> {
    return this.http.post<DebtRequestResponseDto>(`${this.apiUrl}/${id}/decline`, {});
  }
}
