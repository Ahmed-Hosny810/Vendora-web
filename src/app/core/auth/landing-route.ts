import { IdTokenClaims } from '../models/identity/identity-types';
import { ROLES } from '../models/role';

/**
 * Where a user lands right after signing in, decided from their ID-token claims.
 * Returns null for accounts this app is not for (platform staff).
 */
export function landingRoute(claims: IdTokenClaims): string | null {
  // An invited employee must replace the temporary password first.
  if (claims.must_change_password === 'true') {
    return '/first-sign-in';
  }

  switch (claims.user_type) {
    case 'PendingTenant':
      return '/onboarding'; // signed up, business not created yet

    case 'Tenant': {
      const roles = [claims.role ?? []].flat();

      // The subscription does not allow using the business right now.
      if (claims.business_access === 'false') {
        return roles.includes(ROLES.owner) ? '/billing' : '/access-denied';
      }

      const onlyCashier = roles.length > 0 && roles.every((role) => role === ROLES.cashier);
      return onlyCashier ? '/pos' : '/overview';
    }

    default:
      return null; // 'Platform'
  }
}
