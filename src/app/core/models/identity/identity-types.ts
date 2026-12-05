// Values the Identity service uses (Pos.Identity.Domain/Constants), spelled as the backend sends them.
import { Role } from '../role';

/**
 * What kind of account this is.
 *  - PendingTenant: signed up but has not created a business yet (onboarding).
 *  - Tenant:        belongs to a business (owner, admin, cashier, inventory staff).
 *  - Platform:      works for the platform itself.
 */
export type UserType = 'Platform' | 'Tenant' | 'PendingTenant';

/** Roles of platform staff. `Admin` also exists as a tenant role (see ../role). */
export type PlatformRole = 'SuperAdmin' | 'Admin';

/**
 * The ID token: who the signed-in user is. The APP reads this one (decode it, never verify it
 * in the browser). It is issued because the `openid` scope is requested, and it is replaced on
 * every refresh so the claims stay current. The roles claim needs the `roles` scope.
 */
export interface IdTokenClaims {
  sub: string;
  email: string;
  name: string;
  /** The user's full name. */
  given_name: string;
  user_type: UserType;
  /** Missing until the user belongs to a business. */
  tenant_id?: string;
  /** One role arrives as a string, several as an array. Platform users carry platform roles. */
  role?: Role | PlatformRole | (Role | PlatformRole)[];
  /** Present and "true" for invited users who must still replace their temporary password. */
  must_change_password?: 'true' | 'false';
  /** Tenant users only. "false" means the subscription does not allow using the business now. */
  business_access?: 'true' | 'false';
  /** Tenant users only. ISO time until which the access decision above is valid. */
  subscription_access_valid_until?: string;
  /** Tenant users only, when the subscription has an end date. ISO time. */
  subscription_ends_at?: string;
  /** Expiry, seconds since 1970. */
  exp: number;
  iat?: number;
}

/**
 * The access token is for the APIs: the app only attaches it to requests and never reads it,
 * except `exp` to know when to refresh. The backend reads the same claims as the ID token
 * (tenant, user type, roles, business_access) from it to authorize every call.
 */
export interface AccessTokenClaims {
  sub: string;
  exp: number;
}
