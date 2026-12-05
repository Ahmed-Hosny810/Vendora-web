import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { environment } from '../../../envs/environment';
import { errorInterceptor } from '../../../app/core/interceptors/error.interceptor';
import { tokenInterceptor } from '../../../app/core/interceptors/token.interceptor';
import { IdTokenClaims } from '../../../app/core/models/identity/identity-types';
import { TokenResponse } from '../../../app/core/models/identity/token.dto';
import { AuthService } from '../../../app/core/services/identity/auth/auth.service';
import { TokenStoreService } from '../../../app/core/services/identity/token-store/token-store.service';
import { ApiError } from '../../../app/shared/models/ApiError';
import { makeJwt } from '../../helpers/make-jwt';

const API = environment.apiUrl.replace(/\/+$/, '');
const URL = `${API}/api/v1/things`;

const claims: IdTokenClaims = {
  sub: 'u1',
  email: 'a@b.com',
  name: 'a@b.com',
  given_name: 'Ahmed',
  user_type: 'Tenant',
  exp: 9999999999,
};

function tokens(access: string, expiresIn = 600): TokenResponse {
  return {
    access_token: access,
    token_type: 'Bearer',
    expires_in: expiresIn,
    id_token: makeJwt(claims),
    refresh_token: 'refresh-1',
  };
}

describe('token + error interceptors', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let store: TokenStoreService;
  let navigateByUrl: ReturnType<typeof vi.fn>;
  let refresh: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sessionStorage.clear();
    navigateByUrl = vi.fn();
    // A stand-in for AuthService.refresh(): stores a new access token like the real one.
    refresh = vi.fn(() => {
      TestBed.inject(TokenStoreService).save(tokens('access-2'));
      return of(undefined);
    });

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([tokenInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { refresh } },
        { provide: Router, useValue: { navigateByUrl } },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    store = TestBed.inject(TokenStoreService);
  });

  afterEach(() => backend.verify());

  describe('tokenInterceptor', () => {
    it('adds the bearer token to gateway API calls', () => {
      store.save(tokens('access-1'));
      http.get(URL).subscribe();

      const req = backend.expectOne(URL);
      expect(req.request.headers.get('Authorization')).toBe('Bearer access-1');
      req.flush({});
      expect(refresh).not.toHaveBeenCalled();
    });

    it('sends no header when signed out', () => {
      http.get(URL).subscribe();

      const req = backend.expectOne(URL);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({});
    });

    it('leaves other addresses and the token endpoint alone', () => {
      store.save(tokens('access-1'));
      http.get('/i18n/en.json').subscribe();
      http.post(`${API}/connect/token`, {}).subscribe();

      expect(backend.expectOne('/i18n/en.json').request.headers.has('Authorization')).toBe(false);
      expect(backend.expectOne(`${API}/connect/token`).request.headers.has('Authorization')).toBe(
        false,
      );
    });

    it('refreshes first when there is a session but no usable access token', () => {
      store.save(tokens('about-to-expire', 1)); // inside the 30 s margin
      http.get(URL).subscribe();

      const req = backend.expectOne(URL);
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(req.request.headers.get('Authorization')).toBe('Bearer access-2');
      req.flush({});
    });

    it('refreshes once and retries once after a 401', () => {
      store.save(tokens('access-1'));
      let result: unknown;
      http.get(URL).subscribe((r) => (result = r));

      backend.expectOne(URL).flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
      expect(refresh).toHaveBeenCalledTimes(1);

      const retry = backend.expectOne(URL);
      expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
      retry.flush({ ok: true });

      expect(result).toEqual({ ok: true });
    });

    it('gives up when the retry is rejected too', () => {
      store.save(tokens('access-1'));
      let error: unknown;
      http.get(URL).subscribe({ error: (e) => (error = e) });

      backend.expectOne(URL).flush({}, { status: 401, statusText: 'Unauthorized' });
      backend.expectOne(URL).flush({}, { status: 401, statusText: 'Unauthorized' });

      expect(refresh).toHaveBeenCalledTimes(1);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(401);
    });

    it('sends the user to sign-in when the refresh fails', () => {
      store.save(tokens('access-1'));
      refresh.mockReturnValue(throwError(() => new ApiError('The refresh token is invalid.', [], 400)));
      let error: unknown;
      http.get(URL).subscribe({ error: (e) => (error = e) });

      backend.expectOne(URL).flush({}, { status: 401, statusText: 'Unauthorized' });

      expect(navigateByUrl).toHaveBeenCalledWith('/sign-in');
      expect(error).toBeInstanceOf(ApiError);
    });

    it('does not refresh on a 401 when signed out', () => {
      let error: unknown;
      http.get(URL).subscribe({ error: (e) => (error = e) });

      backend.expectOne(URL).flush({}, { status: 401, statusText: 'Unauthorized' });

      expect(refresh).not.toHaveBeenCalled();
      expect(error).toBeInstanceOf(ApiError);
    });
  });

  describe('errorInterceptor', () => {
    it('turns a failed gateway call into an ApiError with the real status', () => {
      let error: ApiError | undefined;
      http.get(URL).subscribe({ error: (e) => (error = e) });

      backend.expectOne(URL).flush(
        { succeeded: false, message: 'Not allowed', errors: ['Nope'] },
        { status: 403, statusText: 'Forbidden' },
      );

      expect(error).toBeInstanceOf(ApiError);
      expect(error?.message).toBe('Not allowed');
      expect(error?.errors).toEqual(['Nope']);
      expect(error?.status).toBe(403);
    });

    it('leaves failures from other addresses as they are', () => {
      let error: unknown;
      http.get('/i18n/en.json').subscribe({ error: (e) => (error = e) });

      backend.expectOne('/i18n/en.json').flush('x', { status: 404, statusText: 'Not Found' });

      expect(error).not.toBeInstanceOf(ApiError);
    });
  });
});
