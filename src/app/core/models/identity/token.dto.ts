// The OAuth / OpenID Connect endpoints of the Identity service (OpenIddict).
// These are standard OAuth messages: snake_case names, a form-encoded request body,
// and NO { succeeded, data } envelope, so they never go through unwrap().

/**
 * GET /connect/authorize query. The browser is sent here after login (with the session cookie);
 * the backend answers with a redirect to `redirect_uri` carrying `code` and `state`.
 */
export interface AuthorizeParams {
  response_type: 'code';
  client_id: string;
  redirect_uri: string;
  scope: string;
  /** Random value the app checks when the browser comes back. */
  state: string;
  /** PKCE: base64url(SHA-256(code_verifier)). */
  code_challenge: string;
  code_challenge_method: 'S256';
}

/** POST /connect/token (application/x-www-form-urlencoded): swap the code for tokens. */
export interface AuthorizationCodeTokenRequest {
  grant_type: 'authorization_code';
  code: string;
  redirect_uri: string;
  client_id: string;
  /** PKCE: the original random secret whose hash was sent as code_challenge. */
  code_verifier: string;
}

/** POST /connect/token (application/x-www-form-urlencoded): get a new access token. */
export interface RefreshTokenRequest {
  grant_type: 'refresh_token';
  refresh_token: string;
  client_id: string;
}

export type TokenRequest = AuthorizationCodeTokenRequest | RefreshTokenRequest;

/** What /connect/token answers on success. */
export interface TokenResponse {
  access_token: string;
  token_type: 'Bearer';
  /** Seconds until the access token expires (10 minutes at most, shorter near the subscription end). */
  expires_in: number;
  /** Only when the offline_access scope was granted. */
  refresh_token?: string;
  /** Who the user is (decode it with IdTokenClaims). Present because the openid scope is requested. */
  id_token?: string;
  scope?: string;
}

/** What /connect/token answers on failure (HTTP 400), e.g. an expired refresh token. */
export interface TokenErrorResponse {
  error: string;
  error_description?: string;
}
