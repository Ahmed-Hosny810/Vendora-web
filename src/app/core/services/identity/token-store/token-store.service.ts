import { computed, Injectable, signal } from '@angular/core';
import { decodeJwt } from '../../../../shared/utils/jwt';
import { IdTokenClaims } from '../../../models/identity/identity-types';
import { TokenResponse } from '../../../models/identity/token.dto';

const ID_TOKEN_KEY = 'vendora.idToken';
const REFRESH_TOKEN_KEY = 'vendora.refreshToken';

/**
 * Holds the three tokens and answers "who is signed in?". It makes no HTTP calls:
 * AuthService gets the tokens and hands them over, the interceptors and guards read them.
 *
 *  - access token:  memory only. Lost on reload, then refreshed with the refresh token.
 *  - ID token:      sessionStorage. The app reads the user's claims from it.
 *  - refresh token: sessionStorage. Rotates on every refresh.
 */
@Injectable({ providedIn: 'root' })
export class TokenStoreService {
  private accessToken: string | null = null;
  private accessTokenExpiresAt = 0; // ms since 1970

  private readonly idToken = signal<string | null>(read(ID_TOKEN_KEY));
  private readonly refreshToken = signal<string | null>(read(REFRESH_TOKEN_KEY));

  /** The user's claims, read from the ID token. null when signed out. */
  readonly claims = computed<IdTokenClaims | null>(() => {
    const token = this.idToken();
    if (!token) return null;
    try {
      return decodeJwt<IdTokenClaims>(token);
    } catch {
      return null; // a corrupted token counts as signed out
    }
  });

  /** There is a session to resume (an ID token and a refresh token exist). */
  readonly hasSession = computed(() => this.claims() !== null && this.refreshToken() !== null);
  readonly userType = computed(() => this.claims()?.user_type ?? null);
  readonly tenantId = computed(() => this.claims()?.tenant_id ?? null);
  /** One role arrives as a string, several as an array: always an array here. */
  readonly roles = computed(() => [this.claims()?.role ?? []].flat());
  /** false only when the backend says the subscription does not allow access now. */
  readonly businessAccess = computed(() => this.claims()?.business_access !== 'false');

  /** Call after a code exchange or a refresh with the /connect/token answer. */
  save(res: TokenResponse): void {
    this.accessToken = res.access_token;
    this.accessTokenExpiresAt = Date.now() + res.expires_in * 1000;
    if (res.id_token) {
      this.idToken.set(res.id_token);
      write(ID_TOKEN_KEY, res.id_token);
    }
    // Rotation: every refresh returns a new refresh token and the old one stops working.
    if (res.refresh_token) {
      this.refreshToken.set(res.refresh_token);
      write(REFRESH_TOKEN_KEY, res.refresh_token);
    }
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  getRefreshToken(): string | null {
    return this.refreshToken();
  }

  /** True while the access token is good for at least `skewSeconds` more. */
  hasFreshAccessToken(skewSeconds = 30): boolean {
    return this.accessToken !== null && Date.now() < this.accessTokenExpiresAt - skewSeconds * 1000;
  }

  /** Sign-out, or a failed refresh. */
  clear(): void {
    this.accessToken = null;
    this.accessTokenExpiresAt = 0;
    this.idToken.set(null);
    this.refreshToken.set(null);
    write(ID_TOKEN_KEY, null);
    write(REFRESH_TOKEN_KEY, null);
  }
}

// sessionStorage can throw (private mode, blocked storage), so it must never crash the app.
function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* the session just will not survive a reload */
  }
}
