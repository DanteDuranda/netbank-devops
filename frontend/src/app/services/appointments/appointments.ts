import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface BranchDto {
  id: number;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
}

export type AppointmentStatus = 'BOOKED' | 'CANCELLED';

export type AppointmentType =
  | 'ACCOUNT_OPENING'
  | 'CASH_WITHDRAWAL'
  | 'LOAN_CONSULTATION'
  | 'GENERAL_SUPPORT';

export interface AppointmentDto {
  id: number;
  branchId: number;
  branchName: string;
  branchAddress: string;
  branchCity: string;
  branchLat: number;
  branchLng: number;
  datetimeLocal: string;
  type: AppointmentType;
  status: AppointmentStatus;
  userId?: number | null;
  userEmail?: string | null;
}

export interface AppointmentCreateRequestDto {
  branchId: number;
  datetimeLocal: string; // "YYYY-MM-DDTHH:mm"
  type: AppointmentType;
}

@Injectable({ providedIn: 'root' })
export class AppointmentsService {
  private http = inject(HttpClient);
  private apiUrl = '/api';

  listBranches(): Observable<BranchDto[]> {
    return this.http.get<BranchDto[]>(`${this.apiUrl}/branches`);
  }

  myAppointments(): Observable<AppointmentDto[]> {
    return this.http.get<AppointmentDto[]>(`${this.apiUrl}/appointments/me`);
  }

  book(request: AppointmentCreateRequestDto): Observable<AppointmentDto> {
    return this.http.post<AppointmentDto>(`${this.apiUrl}/appointments/me`, request);
  }

  cancel(appointmentId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/appointments/me/${appointmentId}`);
  }
}

