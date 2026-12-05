import { landingRoute } from '../../../app/core/auth/landing-route';
import { IdTokenClaims } from '../../../app/core/models/identity/identity-types';

const base: IdTokenClaims = {
  sub: 'u1',
  email: 'a@b.com',
  name: 'a@b.com',
  given_name: 'Ahmed',
  user_type: 'Tenant',
  tenant_id: 't1',
  exp: 9999999999,
};

function claims(overrides: Partial<IdTokenClaims>): IdTokenClaims {
  return { ...base, ...overrides };
}

describe('landingRoute', () => {
  it('sends a user who just signed up to onboarding', () => {
    expect(landingRoute(claims({ user_type: 'PendingTenant', tenant_id: undefined }))).toBe(
      '/onboarding',
    );
  });

  it('sends owners and admins to the overview', () => {
    expect(landingRoute(claims({ role: 'TenantOwner', business_access: 'true' }))).toBe('/overview');
    expect(landingRoute(claims({ role: 'Admin' }))).toBe('/overview');
    expect(landingRoute(claims({ role: 'InventoryStaff' }))).toBe('/overview');
  });

  it('sends a cashier straight to the till', () => {
    expect(landingRoute(claims({ role: 'Cashier' }))).toBe('/pos');
    expect(landingRoute(claims({ role: ['Cashier'] }))).toBe('/pos');
  });

  it('does not treat a cashier who is also a manager as only a cashier', () => {
    expect(landingRoute(claims({ role: ['Cashier', 'Admin'] }))).toBe('/overview');
  });

  it('sends the owner to billing when the subscription does not allow access', () => {
    expect(landingRoute(claims({ role: 'TenantOwner', business_access: 'false' }))).toBe('/billing');
  });

  it('sends other roles to access-denied when the subscription does not allow access', () => {
    expect(landingRoute(claims({ role: 'Cashier', business_access: 'false' }))).toBe(
      '/access-denied',
    );
    expect(landingRoute(claims({ role: 'Admin', business_access: 'false' }))).toBe('/access-denied');
  });

  it('sends an invited user with a temporary password to first-sign-in, before anything else', () => {
    expect(landingRoute(claims({ role: 'Cashier', must_change_password: 'true' }))).toBe(
      '/first-sign-in',
    );
    expect(
      landingRoute(
        claims({ user_type: 'PendingTenant', must_change_password: 'true', tenant_id: undefined }),
      ),
    ).toBe('/first-sign-in');
  });

  it('has no place for platform staff', () => {
    expect(landingRoute(claims({ user_type: 'Platform', role: 'SuperAdmin' }))).toBeNull();
  });

  it('treats a tenant user with no role as a manager screen visitor', () => {
    expect(landingRoute(claims({ role: undefined }))).toBe('/overview');
  });
});
