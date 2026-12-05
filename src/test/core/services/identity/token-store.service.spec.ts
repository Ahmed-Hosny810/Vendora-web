import { TestBed } from '@angular/core/testing';
import { IdTokenClaims } from '../../../../app/core/models/identity/identity-types';
import { TokenResponse } from '../../../../app/core/models/identity/token.dto';
import { TokenStoreService } from '../../../../app/core/services/identity/token-store/token-store.service';

function makeJwt(payload: object): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const base64url = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `header.${base64url}.signature`;
}

const claims: IdTokenClaims = {
  sub: 'u1',
  email: 'owner@shop.com',
  name: 'owner@shop.com',
  given_name: 'أحمد',
  user_type: 'Tenant',
  tenant_id: 't1',
  role: 'TenantOwner',
  business_access: 'true',
  exp: 9999999999,
};

function tokens(overrides: Partial<TokenResponse> = {}): TokenResponse {
  return {
    access_token: 'access-1',
    token_type: 'Bearer',
    expires_in: 600,
    id_token: makeJwt(claims),
    refresh_token: 'refresh-1',
    ...overrides,
  };
}

describe('TokenStoreService', () => {
  let store: TokenStoreService;

  beforeEach(() => {
    sessionStorage.clear();
    store = TestBed.inject(TokenStoreService);
  });

  it('starts signed out', () => {
    expect(store.hasSession()).toBe(false);
    expect(store.claims()).toBeNull();
    expect(store.getAccessToken()).toBeNull();
    expect(store.getRefreshToken()).toBeNull();
  });

  it('save() signs the user in and exposes the claims', () => {
    store.save(tokens());

    expect(store.hasSession()).toBe(true);
    expect(store.getAccessToken()).toBe('access-1');
    expect(store.getRefreshToken()).toBe('refresh-1');
    expect(store.userType()).toBe('Tenant');
    expect(store.tenantId()).toBe('t1');
    expect(store.claims()?.given_name).toBe('أحمد');
  });

  it('always gives roles as an array', () => {
    store.save(tokens());
    expect(store.roles()).toEqual(['TenantOwner']);

    store.save(tokens({ id_token: makeJwt({ ...claims, role: ['Admin', 'Cashier'] }) }));
    expect(store.roles()).toEqual(['Admin', 'Cashier']);

    store.save(tokens({ id_token: makeJwt({ ...claims, role: undefined }) }));
    expect(store.roles()).toEqual([]);
  });

  it('businessAccess is false only when the claim says so', () => {
    store.save(tokens({ id_token: makeJwt({ ...claims, business_access: 'false' }) }));
    expect(store.businessAccess()).toBe(false);

    store.save(tokens({ id_token: makeJwt({ ...claims, business_access: undefined }) }));
    expect(store.businessAccess()).toBe(true);
  });

  it('keeps the old ID and refresh tokens when a response has none', () => {
    store.save(tokens());
    store.save(tokens({ access_token: 'access-2', id_token: undefined, refresh_token: undefined }));

    expect(store.getAccessToken()).toBe('access-2');
    expect(store.getRefreshToken()).toBe('refresh-1');
    expect(store.userType()).toBe('Tenant');
  });

  it('replaces the refresh token when it rotates', () => {
    store.save(tokens());
    store.save(tokens({ refresh_token: 'refresh-2' }));
    expect(store.getRefreshToken()).toBe('refresh-2');
  });

  it('survives a reload except for the access token', () => {
    store.save(tokens());

    TestBed.resetTestingModule();
    const reloaded = TestBed.inject(TokenStoreService);

    expect(reloaded.hasSession()).toBe(true);
    expect(reloaded.getRefreshToken()).toBe('refresh-1');
    expect(reloaded.getAccessToken()).toBeNull();
    expect(reloaded.hasFreshAccessToken()).toBe(false);
  });

  it('hasFreshAccessToken() stops a little before the token expires', () => {
    store.save(tokens({ expires_in: 600 }));
    expect(store.hasFreshAccessToken()).toBe(true);

    store.save(tokens({ expires_in: 20 }));
    expect(store.hasFreshAccessToken()).toBe(false); // inside the 30 s margin
    expect(store.hasFreshAccessToken(10)).toBe(true);
  });

  it('clear() signs out and empties the storage', () => {
    store.save(tokens());
    store.clear();

    expect(store.hasSession()).toBe(false);
    expect(store.getAccessToken()).toBeNull();
    expect(sessionStorage.getItem('vendora.idToken')).toBeNull();
    expect(sessionStorage.getItem('vendora.refreshToken')).toBeNull();
  });

  it('treats a corrupted ID token as signed out', () => {
    store.save(tokens({ id_token: 'garbage' }));
    expect(store.claims()).toBeNull();
    expect(store.hasSession()).toBe(false);
  });
});
