// Mirrors Pos.Auth.WebApi/Controllers/V1/{TenantUsers,Users}Controller (owner / admin only).
import { ROLES, Role } from '../role';

/** A role an owner or admin can invite: every tenant role except the owner. */
export type InvitableRole = Exclude<Role, typeof ROLES.owner>;

/** POST /api/v1/tenant-users: creates an employee and emails them a temporary password. */
export interface CreateTenantUserRequest {
  fullName: string;
  userName: string;
  email: string;
  role: InvitableRole;
}

/** CreateTenantUserResult. */
export interface CreateTenantUserResult {
  userId: string;
  tenantId: string;
  email: string;
  role: InvitableRole;
}

/** POST /api/v1/tenant-users/names: ask for the display names of some users. */
export interface UserNamesRequest {
  userIds: string[];
}

/** The answer: user id to full name. Ids that were not found are missing. */
export type UserNamesResponse = Record<string, string>;

/**
 * POST /api/v1/Users/resend-invitation?userId=...
 * No body: the user id travels in the query string.
 */
export interface ResendInvitationQuery {
  userId: string;
}
