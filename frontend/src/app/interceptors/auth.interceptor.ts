import {
  HttpErrorResponse,
  HttpInterceptorFn
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth/auth';
import { catchError, switchMap, throwError } from 'rxjs';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const isAuthEndpoint =
    req.url.includes('/api/auth/login') ||
    req.url.includes('/api/auth/register') ||
    req.url.includes('/api/auth/refresh') ||
    req.url.includes('/api/auth/logout');

  const accessToken = authService.getAccessToken();

  const authReq =
    !isAuthEndpoint && accessToken
      ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${accessToken}`
        }
      })
      : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      const isRefreshRequest = req.url.includes('/api/auth/refresh');
      const isLoginRequest = req.url.includes('/api/auth/login');

      // Application-level 403 (e.g. restricted account) — do not run token refresh
      const body = error.error;
      const hasApiMessageKey =
        body != null && typeof body === 'object' && 'messageKey' in body && typeof (body as { messageKey?: unknown }).messageKey === 'string';
      if (error.status === 403 && hasApiMessageKey) {
        return throwError(() => error);
      }

      // treat 401 and 403 as authentication failures that can be retried via refresh
      if ((error.status !== 401 && error.status !== 403) || isRefreshRequest || isLoginRequest) {
        return throwError(() => error);
      }

      return authService.refreshToken().pipe(
        switchMap((response) => {
          const retryReq = req.clone({
            setHeaders: {
              Authorization: `Bearer ${response.accessToken}`
            }
          });
          return next(retryReq);
        }),
        catchError((refreshError) => {
          authService.clearAuth();
          router.navigate(['/login']);
          return throwError(() => refreshError);
        })
      );
    })
  );
};
