import { signInStatusFromError } from '../../../app/features/auth/sign-in/sign-in-errors';

describe('signInStatusFromError', () => {
  it('maps a wrong password or unknown email', () => {
    expect(signInStatusFromError('Invalid email or password')).toBe('wrongCredentials');
  });

  it('maps an unconfirmed email', () => {
    expect(signInStatusFromError('Email is not confirmed. Please check your inbox.')).toBe(
      'emailNotVerified',
    );
  });

  it('maps a deactivated account', () => {
    expect(
      signInStatusFromError('This account has been deactivated. Please contact support.'),
    ).toBe('inactive');
  });

  it('shows the server message for everything else', () => {
    expect(signInStatusFromError('Account is locked out due to multiple failed attempts.')).toBe(
      'signInFailed',
    );
    expect(signInStatusFromError('This account is already logged in on another device.')).toBe(
      'signInFailed',
    );
    expect(signInStatusFromError('')).toBe('signInFailed');
  });
});
