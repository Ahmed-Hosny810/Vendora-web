import { describe, expect, it } from 'vitest';
import { Plan } from '../../../app/core/models';
import { toCreateTenantRequest } from '../../../app/features/onboarding/onboarding-request';

const plan: Plan = {
  id: 'p1',
  code: 'growth',
  name: 'Growth',
  description: '',
  price: 500,
  limits: { branches: 2, products: 100, cashiers: 5, variants: true },
};

describe('toCreateTenantRequest', () => {
  it('maps the form to the backend codes', () => {
    expect(
      toCreateTenantRequest(
        { nameEn: ' Nour ', nameAr: ' نور ', type: 'cafe', inventory: 'track' },
        plan,
      ),
    ).toEqual({
      nameEn: 'Nour',
      nameAr: 'نور',
      businessTypeCode: 'CAFE',
      currencyCode: 'EGP',
      inventoryMode: 'TrackStock',
      planCode: 'growth',
    });
  });

  it('uses the backend spelling for the two irregular types', () => {
    const base = { nameEn: 'A', nameAr: '', inventory: 'none' as const };
    expect(toCreateTenantRequest({ ...base, type: 'minimarket' }, plan).businessTypeCode).toBe(
      'MINI_MARKET',
    );
    expect(toCreateTenantRequest({ ...base, type: 'retail' }, plan).businessTypeCode).toBe(
      'GENERAL_RETAIL',
    );
    expect(toCreateTenantRequest({ ...base, type: 'retail' }, plan).inventoryMode).toBe(
      'NoStockTracking',
    );
  });
});
