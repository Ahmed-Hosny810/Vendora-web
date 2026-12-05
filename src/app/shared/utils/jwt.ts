/**
 * Reads the payload of a JWT. It does NOT check the signature: the backend does that.
 * Use the result for display and routing only, never for security decisions.
 * Throws when the token is not a well-formed JWT.
 */
export function decodeJwt<T>(token: string): T {
  const payload = token.split('.')[1];
  // JWTs use base64url; atob only understands plain base64.
  const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
  // atob gives one character per byte; TextDecoder turns the bytes back into text (Arabic included).
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}
