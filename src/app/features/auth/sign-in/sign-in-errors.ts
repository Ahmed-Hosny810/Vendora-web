import { SignInStatus } from '../auth.models';

/**
 * Turns a failed login into one of the sign-in page's states.
 *
 * The backend sends only a message (no error code), so this matches on the wording of
 * UserAuthenticationService. If those messages change, change them here too; an error
 * code in the API response would remove this guesswork.
 */
export function signInStatusFromError(message: string): SignInStatus {
  const text = message.toLowerCase();
  if (text.includes('invalid email or password')) return 'wrongCredentials';
  if (text.includes('not confirmed')) return 'emailNotVerified';
  if (text.includes('deactivated')) return 'inactive';
  return 'signInFailed'; // locked out, signed in elsewhere, expired temporary password, network...
}
