import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import {AuthService} from '../services/auth/auth';
import { of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const token = authService.getAccessToken();
  console.log('DEBUG: authGuard - Token present:', !!token);

  if (!token) {
    return router.createUrlTree(['/login']);
  }

  // if token not expired, allow
  if (!authService.isAccessTokenExpired()) {
    return true;
  }

  // token expired, attempt refresh
  return authService.refreshToken().pipe(
    map(() => true),
    catchError(() => of(router.createUrlTree(['/login'])))
  );
};
