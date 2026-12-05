import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../envs/environment';
import { AuthService } from '../../../../app/core/services/identity/auth/auth.service';
import { TokenStoreService } from '../../../../app/core/services/identity/token-store/token-store.service';
import { TokenResponse } from '../../../../app/core/models/identity/token.dto';
import { ApiError } from '../../../../app/shared/models/ApiError';

const ORIGIN = 'https://localhost:4200';

const tokens: TokenResponse = {
  access_token: 'access-1',
  token_type: 'Bearer',
  expires_in: 600,
  id_token: 'header.payload.signature',
  refresh_token: 'refresh-1',
};

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let store: TokenStoreService;
  let assign: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sessionStorage.clear();
    assign = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        // Only what the service uses: the page origin and the navigation call.
        { provide: DOCUMENT, useValue: { location: { origin: ORIGIN, assign } } },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(TokenStoreService);
  });

  afterEach(() => http.verify());

  describe('plain calls', () => {
    it('register POSTs the body and unwraps the answer', () => {
      let result: string | undefined;
      const body = {
        userName: 'ahmed',
        email: 'a@b.com',
        fullName: 'Ahmed',
        password: 'secret1',
        confirmPassword: 'secret1',
      };
      service.register(body).subscribe((r) => (result = r));

      const req = http.expectOne('/api/v1/Authentication/register');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(body);
      req.flush({ succeeded: true, message: null, errors: null, data: 'user-id' });

      expect(result).toBe('user-id');
    });

    it('confirmEmail sends userId and token as query parameters', () => {
      service.confirmEmail({ userId: 'u1', token: 't1' }).subscribe();

      const req = http.expectOne((r) => r.url === '/api/v1/Authentication/confirmEmail');
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('userId')).toBe('u1');
      expect(req.request.params.get('token')).toBe('t1');
      req.flush({ succeeded: true, message: null, errors: null, data: true });
    });

    it('resetPassword sends everything in the query string, with no body', () => {
      service
        .resetPassword({ userId: 'u1', token: 't1', newPassword: 'n', confirmNewPassword: 'n' })
        .subscribe();

      const req = http.expectOne((r) => r.url === '/api/v1/Authentication/reset-password');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toBeNull();
      expect(req.request.params.get('newPassword')).toBe('n');
      req.flush({ succeeded: true, message: null, errors: null, data: 'ok' });
    });

    it('logout clears the tokens even when the server call fails', () => {
      store.save(tokens);
      service.logout().subscribe();

      http.expectOne('/api/v1/Authentication/logout').flush('boom', {
        status: 500,
        statusText: 'Server Error',
      });

      expect(store.hasSession()).toBe(false);
      expect(store.getAccessToken()).toBeNull();
    });
  });

  // crypto.subtle is missing in some test environments (it is needed for the PKCE hash).
  it.skipIf(!globalThis.crypto?.subtle)(
    'login saves PKCE state, posts with credentials, then navigates to the gateway',
    async () => {
      service.login('a@b.com', 'secret1').subscribe();
      // startPkce is async, so give it a tick before the request appears.
      await new Promise((resolve) => setTimeout(resolve));

      const req = http.expectOne('/api/v1/Authentication/login');
      expect(req.request.withCredentials).toBe(true);
      expect(req.request.body.email).toBe('a@b.com');
      expect(req.request.body.returnUrl).toContain('/connect/authorize?');
      expect(req.request.body.returnUrl).toContain('code_challenge_method=S256');
      expect(sessionStorage.getItem('vendora.pkceVerifier')).toBeTruthy();
      expect(sessionStorage.getItem('vendora.pkceState')).toBeTruthy();

      req.flush({
        succeeded: true,
        message: 'Login successful.',
        errors: null,
        data: { returnUrl: '/connect/authorize?x=1' },
      });

      expect(assign).toHaveBeenCalledWith(`${environment.apiUrl.replace(/\/+$/, '')}/connect/authorize?x=1`);
    },
  );

  describe('completeSignIn', () => {
    beforeEach(() => {
      sessionStorage.setItem('vendora.pkceVerifier', 'verifier-1');
      sessionStorage.setItem('vendora.pkceState', 'state-1');
    });

    it('swaps the code for tokens and stores them', () => {
      let done = false;
      service.completeSignIn('code-1', 'state-1').subscribe(() => (done = true));

      const req = http.expectOne('/connect/token');
      expect(req.request.method).toBe('POST');
      const body = req.request.body.toString();
      expect(body).toContain('grant_type=authorization_code');
      expect(body).toContain('code=code-1');
      expect(body).toContain('code_verifier=verifier-1');
      req.flush(tokens);

      expect(done).toBe(true);
      expect(store.getAccessToken()).toBe('access-1');
      expect(store.getRefreshToken()).toBe('refresh-1');
    });

    it('rejects a state that does not match, without calling the server', () => {
      let error: unknown;
      service.completeSignIn('code-1', 'someone-elses-state').subscribe({ error: (e) => (error = e) });

      expect(error).toBeInstanceOf(ApiError);
      http.expectNone('/connect/token');
    });

    it('can only be used once', () => {
      service.completeSignIn('code-1', 'state-1').subscribe();
      http.expectOne('/connect/token').flush(tokens);

      let error: unknown;
      service.completeSignIn('code-1', 'state-1').subscribe({ error: (e) => (error = e) });
      expect(error).toBeInstanceOf(ApiError);
    });

    it('turns a token endpoint failure into an ApiError', () => {
      let error: ApiError | undefined;
      service.completeSignIn('code-1', 'state-1').subscribe({ error: (e) => (error = e) });

      http.expectOne('/connect/token').flush(
        { error: 'invalid_grant', error_description: 'The code is invalid.' },
        { status: 400, statusText: 'Bad Request' },
      );

      expect(error?.message).toBe('The code is invalid.');
      expect(error?.status).toBe(400);
    });
  });

  describe('refresh', () => {
    it('fails without a session', () => {
      let error: unknown;
      service.refresh().subscribe({ error: (e) => (error = e) });
      expect(error).toBeInstanceOf(ApiError);
      http.expectNone('/connect/token');
    });

    it('sends the refresh token and stores the rotated tokens', () => {
      store.save(tokens);
      service.refresh().subscribe();

      const req = http.expectOne('/connect/token');
      expect(req.request.body.toString()).toContain('refresh_token=refresh-1');
      req.flush({ ...tokens, access_token: 'access-2', refresh_token: 'refresh-2' });

      expect(store.getAccessToken()).toBe('access-2');
      expect(store.getRefreshToken()).toBe('refresh-2');
    });

    it('shares one request between parallel callers', () => {
      store.save(tokens);
      let finished = 0;
      service.refresh().subscribe(() => finished++);
      service.refresh().subscribe(() => finished++);
      service.refresh().subscribe(() => finished++);

      http.expectOne('/connect/token').flush(tokens); // expectOne fails if there were several

      expect(finished).toBe(3);
    });

    it('can start a new refresh after the previous one finished', () => {
      store.save(tokens);
      service.refresh().subscribe();
      http.expectOne('/connect/token').flush(tokens);

      service.refresh().subscribe();
      http.expectOne('/connect/token').flush(tokens);
    });

    it('signs the user out when the refresh fails', () => {
      store.save(tokens);
      let error: unknown;
      service.refresh().subscribe({ error: (e) => (error = e) });

      http.expectOne('/connect/token').flush(
        { error: 'invalid_grant' },
        { status: 400, statusText: 'Bad Request' },
      );

      expect(error).toBeInstanceOf(ApiError);
      expect(store.hasSession()).toBe(false);
    });
  });
});
