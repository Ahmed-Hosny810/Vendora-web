import { describe, expect, it } from 'vitest';
import { registerConflicts } from '../../../app/features/auth/register/register-errors';

describe('registerConflicts', () => {
  it('flags a taken username', () => {
    expect(registerConflicts("Registration failed: Username 'sara' is already taken.")).toEqual({
      username: true,
      email: false,
    });
  });

  it('flags both when both are taken', () => {
    const message =
      "Registration failed: Username 'a' is already taken., Email 'a@b.com' is already taken.";
    expect(registerConflicts(message)).toEqual({ username: true, email: true });
  });

  it('flags nothing for other failures', () => {
    expect(registerConflicts('Password must be at least 6 characters long')).toEqual({
      username: false,
      email: false,
    });
  });
});
