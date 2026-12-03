/**
 * Tenant roles, spelled exactly as the backend and the token's role claim:
 * TenantOwner, Admin, Cashier, InventoryStaff (Identity TenantRoles).
 * Show friendly names through the translation files, never by renaming these.
 */
export const ROLES = {
  owner: 'TenantOwner',
  admin: 'Admin',
  cashier: 'Cashier',
  inventoryStaff: 'InventoryStaff',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

/** Owners and admins manage the business; cashiers and inventory staff don't. */
export function isManagerRole(role: Role | null | undefined): boolean {
  return role === ROLES.owner || role === ROLES.admin;
}
