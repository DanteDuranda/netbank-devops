import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { TranslationService, AppLanguage } from '../translation/translation';

export interface AuthTokenResponse {
  accessToken: string;
  language?: string | null;
  role?: string | null;
  accountStatus?: string | null;
}

export interface RegistrationPendingResponse {
  messageKey: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private apiUrl = '/api/auth';
  private translation = inject(TranslationService);

  isLoggedIn = signal<boolean>(!!localStorage.getItem('accessToken'));
  /** JWT claim + login/refresh: USER or ADMIN */
  userRole = signal<string | null>(null);
  /** JWT claim + login/refresh: ACTIVE, RESTRICTED, etc. */
  accountStatus = signal<string | null>(null);

  constructor(private http: HttpClient) {
    this.syncClaimsFromToken();
  }

  register(userData: unknown): Observable<RegistrationPendingResponse> {
    return this.http.post<RegistrationPendingResponse>(`${this.apiUrl}/register`, userData, {
      withCredentials: true
    });
  }

  login(userData: unknown): Observable<AuthTokenResponse> {
    return this.http.post<AuthTokenResponse>(`${this.apiUrl}/login`, userData, {
      withCredentials: true
    }).pipe(
      tap(response => {
        this.setAccessToken(response.accessToken);
        this.isLoggedIn.set(true);
        this.applyLanguageFromAuth(response);
        if (response.role) {
          this.userRole.set(response.role);
        }
        if (response.accountStatus) {
          this.accountStatus.set(response.accountStatus);
        }
      })
    );
  }

  refreshToken(): Observable<AuthTokenResponse> {
    return this.http.post<AuthTokenResponse>(`${this.apiUrl}/refresh`, {}, {
      withCredentials: true
    }).pipe(
      tap(response => {
        this.setAccessToken(response.accessToken);
        this.isLoggedIn.set(true);
        this.applyLanguageFromAuth(response);
        if (response.role) {
          this.userRole.set(response.role);
        }
        if (response.accountStatus) {
          this.accountStatus.set(response.accountStatus);
        }
      })
    );
  }

  private applyLanguageFromAuth(response: AuthTokenResponse): void {
    const lang: AppLanguage = response.language === 'en' ? 'en' : 'hu';
    this.translation.setLanguage(lang);
  }

  logout() {
    localStorage.removeItem('accessToken');
    this.isLoggedIn.set(false);
    this.userRole.set(null);
    this.accountStatus.set(null);

    return this.http.post(`${this.apiUrl}/logout`, {}, {
      withCredentials: true
    });
  }

  getAccessToken(): string | null {
    return localStorage.getItem('accessToken');
  }

  setAccessToken(token: string) {
    localStorage.setItem('accessToken', token);
    this.syncClaimsFromToken();
  }

  isAdmin(): boolean {
    return this.userRole() === 'ADMIN';
  }

  isRestricted(): boolean {
    return this.accountStatus() === 'RESTRICTED';
  }

  private syncClaimsFromToken(): void {
    const token = this.getAccessToken();
    if (!token) {
      this.userRole.set(null);
      this.accountStatus.set(null);
      return;
    }
    try {
      const parts = token.split('.');
      if (parts.length < 2) {
        this.userRole.set(null);
        this.accountStatus.set(null);
        return;
      }
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      this.userRole.set(typeof payload?.role === 'string' ? payload.role : null);
      this.accountStatus.set(typeof payload?.acct === 'string' ? payload.acct : null);
    } catch {
      this.userRole.set(null);
      this.accountStatus.set(null);
    }
  }

  isAccessTokenExpired(allowClockSkewSeconds = 30): boolean {
    const token = this.getAccessToken();
    if (!token) return true;

    try {
      const parts = token.split('.');
      if (parts.length < 2) return true;
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      const exp = payload?.exp;
      if (!exp) return true;
      const nowSec = Math.floor(Date.now() / 1000);
      return nowSec > (exp + allowClockSkewSeconds);
    } catch (e) {
      console.warn('[AuthService] failed to parse token payload', e);
      return true;
    }
  }

  clearAuth() {
    localStorage.removeItem('accessToken');
    this.isLoggedIn.set(false);
    this.userRole.set(null);
    this.accountStatus.set(null);
  }

  initializeAuth() {
    const token = this.getAccessToken();

    if (!token) {
      this.isLoggedIn.set(false);
      this.userRole.set(null);
      this.accountStatus.set(null);
      return;
    }

    this.syncClaimsFromToken();

    this.refreshToken().subscribe({
      next: () => this.isLoggedIn.set(true),
      error: () => this.clearAuth()
    });
  }
}
