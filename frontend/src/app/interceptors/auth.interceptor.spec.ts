import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let server: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('accessToken', 'regi');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    server.verify();
    localStorage.clear();
  });

  it('lejárt token után egyszer frissít, és új tokennel megismétli a kérést', () => {
    let result: unknown;
    http.get('/api/accounts/me').subscribe(value => (result = value));

    const first = server.expectOne('/api/accounts/me');
    expect(first.request.headers.get('Authorization')).toBe('Bearer regi');
    first.flush(null, { status: 403, statusText: 'Forbidden' });
    server.expectOne('/api/auth/refresh').flush({ accessToken: 'uj', language: 'hu' });
    const retry = server.expectOne('/api/accounts/me');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer uj');
    retry.flush(['ok']);

    expect(result).toEqual(['ok']);
  });

  it('sikertelen frissítés után kiléptet és a belépésre irányít', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http.get('/api/accounts/me').subscribe({ error: () => undefined });

    server.expectOne('/api/accounts/me').flush(null, { status: 403, statusText: 'Forbidden' });
    server.expectOne('/api/auth/refresh').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('az alkalmazás saját 403-as hibájánál nem frissít', () => {
    let status = 0;
    http.post('/api/transactions', {}).subscribe({ error: e => (status = e.status) });
    server
      .expectOne('/api/transactions')
      .flush({ messageKey: 'USER.ERROR.ACCOUNT_RESTRICTED' }, { status: 403, statusText: 'Forbidden' });
    expect(status).toBe(403);
  });
});
