import { HttpClient, HttpParams } from '@angular/common/http';
import { DOCUMENT, inject, Injectable } from '@angular/core';
import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { unwrap } from '../../../../shared/utils/unwrap';
import {
  ChangeTempPasswordRequest,
  ConfirmEmailQuery,
  ForgotPasswordRequest,
  LoginRedirect,
  LoginRequest,
  RegisterRequest,
  ResetPasswordQuery,
} from '../../../models/identity/auth.dto';
import { TokenResponse } from '../../../models/identity/token.dto';
import {
  catchError,
  finalize,
  from,
  map,
  Observable,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import { TokenStoreService } from '../token-store/token-store.service';
import { codeChallenge, randomString } from '../../../../shared/utils/pkce';
import { environment } from '../../../../../envs/environment';
import { ApiError } from '../../../../shared/models/ApiError';
import { toApiError } from '../../../../shared/utils/to-api-error';

const CLIENT_ID = 'pos-angular-client';
const SCOPE = 'openid profile email roles offline_access';
const VERIFIER_KEY = 'vendora.pkceVerifier';
const STATE_KEY = 'vendora.pkceState';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokens = inject(TokenStoreService);
  private readonly document = inject(DOCUMENT);
  private readonly apiBaseUrl = environment.apiUrl.replace(/\/+$/, '');
  /** The refresh request while it is running, so parallel callers share one (refresh tokens rotate). */
  private refreshInFlight$: Observable<void> | null = null;

  private get redirectUri(): string {
    return `${this.document.location.origin}/auth/callback`;
  }

  register(req: RegisterRequest) {
    return this.http
      .post<ApiResponse<string>>('/api/v1/Authentication/register', req)
      .pipe(unwrap());
  }
  confirmEmail(q: ConfirmEmailQuery) {
    return this.http
      .get<ApiResponse<boolean>>('/api/v1/Authentication/confirmEmail', { params: { ...q } })
      .pipe(unwrap());
  }
  forgotPassword(req: ForgotPasswordRequest) {
    return this.http
      .post<ApiResponse<string>>('/api/v1/Authentication/forgot-password', req)
      .pipe(unwrap());
  }
  resetPassword(q: ResetPasswordQuery) {
    // the backend reads these from the query string
    return this.http
      .post<ApiResponse<string>>('/api/v1/Authentication/reset-password', null, {
        params: { ...q },
      })
      .pipe(unwrap());
  }
  changeTempPassword(req: ChangeTempPasswordRequest) {
    return this.http
      .post<ApiResponse<string>>('/api/v1/Authentication/change-temp-password', req)
      .pipe(unwrap());
  }

  logout(): Observable<void> {
    return this.http
      .post('/api/v1/Authentication/logout', null, { withCredentials: true }) // sends and clears the session cookie
      .pipe(
        catchError(() => of(null)), // sign out locally even if the server call fails
        tap(() => this.tokens.clear()),
        map(() => undefined),
      );
  }

  /** Steps 1-5: PKCE, login, then send the browser to /connect/authorize. The page is left behind. */
  login(email: string, password: string): Observable<void> {
    return from(this.startPkce()).pipe(
      switchMap((returnUrl) =>
        this.http
          .post<ApiResponse<LoginRedirect>>(
            '/api/v1/Authentication/login',
            { email, password, returnUrl } satisfies LoginRequest,
            { withCredentials: true }, // accept the session cookie
          )
          .pipe(unwrap()),
      ),
      tap(({ returnUrl }) => this.document.location.assign(this.apiBaseUrl + returnUrl)),
      map(() => undefined),
    );
  }

  completeSignIn(code: string, state: string): Observable<void> {
    const verifier = sessionStorage.getItem(VERIFIER_KEY);
    const expectedState = sessionStorage.getItem(STATE_KEY);
    sessionStorage.removeItem(VERIFIER_KEY);
    sessionStorage.removeItem(STATE_KEY);

    if (!verifier || !expectedState || state !== expectedState) {
      return throwError(() => new ApiError('Sign-in could not be verified. Please try again.'));
    }

    return this.requestTokens({
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.redirectUri,
      client_id: CLIENT_ID,
      code_verifier: verifier,
    });
  }

  /**
   * Swaps the refresh token for new tokens. Callers that arrive while a refresh is running
   * share it: a second refresh with the already-used token would sign the user out.
   */
  refresh(): Observable<void> {
    const refreshToken = this.tokens.getRefreshToken();
    if (!refreshToken) {
      return throwError(() => new ApiError('No session.'));
    }

    this.refreshInFlight$ ??= this.requestTokens({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: CLIENT_ID,
    }).pipe(
      catchError((e) => {
        this.tokens.clear(); // the session is over
        return throwError(() => e);
      }),
      finalize(() => (this.refreshInFlight$ = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshInFlight$;
  }

  /** The one place that talks to /connect/token (standard OAuth: form body, no { succeeded } envelope). */
  private requestTokens(body: Record<string, string>): Observable<void> {
    return this.http
      .post<TokenResponse>('/connect/token', new HttpParams({ fromObject: body }))
      .pipe(
        tap((res) => this.tokens.save(res)),
        map(() => undefined),
        // The error interceptor already does this in the app; this keeps it true without one.
        catchError((e) => throwError(() => toApiError(e))),
      );
  }

  private async startPkce(): Promise<string> {
    const verifier = randomString();
    const state = randomString(16);

    sessionStorage.setItem(VERIFIER_KEY, verifier);
    sessionStorage.setItem(STATE_KEY, state);

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: CLIENT_ID,
      redirect_uri: this.redirectUri,
      scope: SCOPE,
      state,
      code_challenge: await codeChallenge(verifier),
      code_challenge_method: 'S256',
    });

    return `/connect/authorize?${params}`;
  }
}
