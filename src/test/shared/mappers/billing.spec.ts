import { describe, expect, it } from 'vitest';
import { SubscriptionInvoiceDto } from '../../../app/core/models/tenant/subscription-invoice.dto';
import { SubscriptionPlanDto } from '../../../app/core/models/tenant/subscription-plan.dto';
import { TenantSubscriptionDto } from '../../../app/core/models/tenant/tenant.dto';
import {
  isVisibleInvoice,
  toBillingInvoice,
  toPlanUsage,
  toSubscription,
} from '../../../app/shared/mappers/billing';

const invoice: SubscriptionInvoiceDto = {
  id: 'inv-1',
  tenantId: 't-1',
  tenantSubscriptionId: 's-1',
  invoiceNumber: 'INV-0001',
  periodStart: '2026-12-01T00:00:00Z',
  periodEnd: '2026-12-31T00:00:00Z',
  total: 199,
  status: 'Unpaid',
  dueDate: '2026-12-10T00:00:00Z',
  paidAt: null,
};

const plan: SubscriptionPlanDto = {
  id: 'p-1',
  code: 'STARTER',
  nameEn: 'Starter',
  nameAr: 'المبتدئ',
  descriptionEn: null,
  descriptionAr: null,
  monthlyPrice: 199,
  currencyCode: 'EGP',
  branchLimit: 1,
  productLimit: null,
  cashierLimit: 2,
  allowVariants: false,
};

const subscription: TenantSubscriptionDto = {
  id: 's-1',
  tenantId: 't-1',
  planId: 'p-1',
  planCode: 'STARTER',
  planNameAr: 'المبتدئ',
  planNameEn: 'Starter',
  monthlyPrice: 199,
  currencyCode: 'EGP',
  branchLimit: 1,
  productLimit: null,
  cashierLimit: 2,
  allowVariants: false,
  status: 'Active',
  currentPeriodStart: '2026-12-01T00:00:00Z',
  currentPeriodEnd: '2026-12-31T00:00:00Z',
  gracePeriodEndsAt: null,
};

describe('toBillingInvoice', () => {
  it('maps the amounts, dates and plan name', () => {
    const result = toBillingInvoice(invoice, 'Starter');
    expect(result).toMatchObject({
      id: 'inv-1',
      number: 'INV-0001',
      amount: 199,
      planName: 'Starter',
      status: 'unpaid',
      paidAt: null,
    });
    expect(result.dueAt).toEqual(new Date('2026-12-10T00:00:00Z'));
  });

  it.each([
    ['Unpaid', 'unpaid'],
    ['Paid', 'paid'],
    ['Overdue', 'overdue'],
    ['Cancelled', 'cancelled'],
  ] as const)('maps %s to %s', (api, ui) => {
    expect(toBillingInvoice({ ...invoice, status: api }, '').status).toBe(ui);
  });

  it('turns paidAt into a date', () => {
    const result = toBillingInvoice({ ...invoice, status: 'Paid', paidAt: '2026-12-02T10:00:00Z' }, '');
    expect(result.paidAt).toEqual(new Date('2026-12-02T10:00:00Z'));
  });
});

describe('isVisibleInvoice', () => {
  it('hides cancelled invoices only', () => {
    expect(isVisibleInvoice({ ...invoice, status: 'Cancelled' })).toBe(false);
    expect(isVisibleInvoice({ ...invoice, status: 'Overdue' })).toBe(true);
  });
});

describe('toSubscription', () => {
  it('uses the full plan card when the plan is listed', () => {
    const result = toSubscription(subscription, [plan], 'en');
    expect(result.plan.name).toBe('Starter');
    expect(result.status).toBe('active');
  });

  it('falls back to the subscription own plan fields, in the chosen language', () => {
    const result = toSubscription(subscription, [], 'ar');
    expect(result.plan.name).toBe('المبتدئ');
    expect(result.plan.limits).toEqual({
      branches: 1,
      products: null,
      cashiers: 2,
      variants: false,
    });
  });

  it.each([
    ['Active', 'active'],
    ['PastDue', 'pastDue'],
    ['Pending', 'expired'],
    ['Expired', 'expired'],
    ['Cancelled', 'expired'],
  ] as const)('reads %s as %s', (api, ui) => {
    expect(toSubscription({ ...subscription, status: api }, [plan], 'en').status).toBe(ui);
  });

  it('does not fail while the period dates are still empty', () => {
    const result = toSubscription(
      { ...subscription, currentPeriodStart: null, currentPeriodEnd: null },
      [plan],
      'en',
    );
    expect(Number.isNaN(result.periodEnd.getTime())).toBe(false);
  });
});

describe('toPlanUsage', () => {
  it('maps the counters, and zeros when there are none', () => {
    expect(
      toPlanUsage({ branchCount: 2, productCount: 30, cashierCount: 1, updatedAt: '' }),
    ).toEqual({ branches: 2, products: 30, cashiers: 1 });
    expect(toPlanUsage(null)).toEqual({ branches: 0, products: 0, cashiers: 0 });
  });
});
