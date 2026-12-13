import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AccountPackage } from '../../models/AccountPackage';

@Injectable({
  providedIn: 'root'
})
export class AccountPackageService {
  private http = inject(HttpClient);
  private apiUrl = '/api/packages';

  getPackages(): Observable<AccountPackage[]> {
    return this.http.get<AccountPackage[]>(this.apiUrl);
  }
}

