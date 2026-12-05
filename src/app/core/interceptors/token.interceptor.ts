import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, of, switchMap, throwError } from 'rxjs';

import { ApiError } from '../../shared/models/ApiError';
import { AuthService } from '../services/identity/auth/auth.service';
import { TokenStoreService } from '../services/identity/token-store/token-store.service';
import { isGatewayApiUrl } from './gateway-url';

/**
 * Adds "Authorization: Bearer <access token>" to every call to the gateway's API.
 *  - Before sending: if there is a session but the access token is missing (after a page
 *    reload) or about to expire, it refreshes first.
 *  - After a 401: it refreshes once and sends the request again once.
 *  - When the session cannot be refreshed, it sends the user to the sign-in page.
 * Parallel refreshes are shared by AuthService.refresh(), so only one runs.
 * Must be registered BEFORE the error interceptor, so errors reach it as ApiError.
 */
export const tokenInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isGatewayApiUrl(req.url)) {
    return next(req);
  }

  const tokens = inject(TokenStoreService);
  const auth = inject(AuthService);
  const router = inject(Router);

  const send = () => {
    const token = tokens.getAccessToken();
    return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
  };

  const refreshOrEndSession = () =>
    auth.refresh().pipe(
      catchError((error) => {
        void router.navigateByUrl('/sign-in');
        return throwError(() => error);
      }),
    );

  const ready$ =
    tokens.hasSession() && !tokens.hasFreshAccessToken() ? refreshOrEndSession() : of(undefined);

  return ready$.pipe(
    switchMap(send),
    catchError((error) => {
      if (error instanceof ApiError && error.status === 401 && tokens.hasSession()) {
        return refreshOrEndSession().pipe(switchMap(send)); // one retry only
      }
      return throwError(() => error);
    }),
  );
};
