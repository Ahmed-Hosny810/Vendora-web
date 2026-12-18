import { IdTokenClaims } from '../models/identity/identity-types';
import { ROLES } from '../models/role';

/** The parts of the app a signed-in user may or may not enter. */
export type Area = 'first-sign-in' | 'onboarding' | 'pos' | 'app' | 'billing' | 'access-denied';

/** Mirrors landingRoute(): every route it can return is an area its user may enter. */
export function canEnter(area: Area, claims: IdTokenClaims): boolean {
  const mustChange = claims.must_change_password === 'true';

  if (area === 'first-sign-in') return mustChange;
  if (mustChange) return false; // must set a password before anything else

  const roles = [claims.role ?? []].flat();
  const isOwner = roles.includes(ROLES.owner);

  // A PendingTenant is creating the business. Once it exists the user becomes a Tenant owner,
  // who still needs the invoice, payment and welcome steps of the same flow.
  if (area === 'onboarding') {
    return claims.user_type === 'PendingTenant' || (claims.user_type === 'Tenant' && isOwner);
  }
  if (claims.user_type !== 'Tenant') return false;

  const hasAccess = claims.business_access !== 'false';
  const onlyCashier = roles.length > 0 && roles.every((role) => role === ROLES.cashier);

  switch (area) {
    case 'billing':
      return isOwner || roles.includes(ROLES.admin); // managers reach billing even when access is lost
    case 'access-denied':
      return !hasAccess && !isOwner;
    case 'pos':
      return (
        hasAccess &&
        (roles.includes(ROLES.cashier) ||
          roles.includes(ROLES.owner) ||
          roles.includes(ROLES.admin))
      );
    case 'app':
      return hasAccess && !onlyCashier;
  }
}
