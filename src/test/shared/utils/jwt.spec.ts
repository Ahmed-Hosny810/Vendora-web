import { decodeJwt } from '../../../app/shared/utils/jwt';

/** Builds a token the way the backend does: base64url(header).base64url(payload).signature */
function makeJwt(payload: object): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const base64url = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `header.${base64url}.signature`;
}

describe('decodeJwt', () => {
  it('returns the payload', () => {
    expect(decodeJwt<{ sub: string }>(makeJwt({ sub: 'u1' }))).toEqual({ sub: 'u1' });
  });

  it('keeps Arabic text intact', () => {
    expect(decodeJwt<{ given_name: string }>(makeJwt({ given_name: 'أحمد حسني' }))).toEqual({
      given_name: 'أحمد حسني',
    });
  });

  it('handles the base64url characters - and _', () => {
    // These characters produce '-' / '_' once encoded.
    const payload = { text: '>>>???~~~' };
    expect(decodeJwt<typeof payload>(makeJwt(payload))).toEqual(payload);
  });

  it('throws on a token that is not a JWT', () => {
    expect(() => decodeJwt('not-a-jwt')).toThrow();
    expect(() => decodeJwt('a.%%%.c')).toThrow();
  });
});
