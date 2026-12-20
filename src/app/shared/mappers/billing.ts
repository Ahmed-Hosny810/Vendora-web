import { Plan } from '../../core/models';
import { SubscriptionInvoiceDto } from '../../core/models/tenant/subscription-invoice.dto';
import { InvoiceStatus as ApiInvoiceStatus } from '../../core/models/tenant/tenant-statuses';
import {
  TenantDto,
  TenantSubscriptionDto,
  TenantUsageCountersDto,
} from '../../core/models/tenant/tenant.dto';
import { toPlan } from './plan';
import { SubscriptionPlanDto } from '../../core/models/tenant/subscription-plan.dto';
import {
  BillingInvoice,
  InvoiceStatus,
  PlanUsage,
  Subscription,
  SubscriptionStatus,
} from '../../features/billing/billing.models';

const INVOICE_STATUS: Record<ApiInvoiceStatus, InvoiceStatus> = {
  Unpaid: 'unpaid',
  Paid: 'paid',
  Overdue: 'overdue',
  Cancelled: 'cancelled',
};

/**
 * The subscription as Billing shows it. A subscription that is not paid up (Pending, Expired,
 * Cancelled) reads as "expired"; PastDue keeps selling, so it stays "pastDue".
 */
const SUBSCRIPTION_STATUS: Record<TenantSubscriptionDto['status'], SubscriptionStatus> = {
  Active: 'active',
  PastDue: 'pastDue',
  Pending: 'expired',
  Expired: 'expired',
  Cancelled: 'expired',
};

/** Invoices that were cancelled are history nobody has to act on: Billing leaves them out. */
export function isVisibleInvoice(dto: SubscriptionInvoiceDto): boolean {
  return dto.status !== 'Cancelled';
}

export function toBillingInvoice(dto: SubscriptionInvoiceDto, planName: string): BillingInvoice {
  return {
    id: dto.id,
    number: dto.invoiceNumber,
    // The API has no issue date: the billing period start is the closest thing.
    issuedAt: new Date(dto.periodStart),
    dueAt: new Date(dto.dueDate),
    periodStart: new Date(dto.periodStart),
    periodEnd: new Date(dto.periodEnd),
    planName,
    amount: dto.total,
    status: INVOICE_STATUS[dto.status],
    paidAt: dto.paidAt ? new Date(dto.paidAt) : null,
    paidWith: null,
  };
}

/** The plan of the subscription: the full plan card when it's in the list, else its own fields. */
export function toSubscription(
  dto: TenantSubscriptionDto,
  plans: SubscriptionPlanDto[],
  lang: 'en' | 'ar',
): Subscription {
  const full = plans.find((p) => p.id === dto.planId);
  const plan: Plan = full
    ? toPlan(full, lang)
    : {
        id: dto.planId,
        code: dto.planCode ?? '',
        name: (lang === 'ar' ? dto.planNameAr || dto.planNameEn : dto.planNameEn || dto.planNameAr) ?? '',
        description: '',
        price: dto.monthlyPrice ?? 0,
        limits: {
          branches: dto.branchLimit,
          products: dto.productLimit,
          cashiers: dto.cashierLimit,
          variants: dto.allowVariants,
        },
      };

  return {
    plan,
    status: SUBSCRIPTION_STATUS[dto.status],
    // Dates are null until the first payment activates the subscription.
    periodStart: dto.currentPeriodStart ? new Date(dto.currentPeriodStart) : new Date(),
    periodEnd: dto.currentPeriodEnd ? new Date(dto.currentPeriodEnd) : new Date(),
  };
}

/** The subscription the business is using now; a business that never paid has only a Pending one. */
export function currentSubscription(tenant: TenantDto): TenantSubscriptionDto | null {
  const all = tenant.tenantSubscriptions.filter((s) => s !== null);
  return all.find((s) => s.status === 'Active' || s.status === 'PastDue') ?? all[0] ?? null;
}

export function toPlanUsage(dto: TenantUsageCountersDto | null): PlanUsage {
  return {
    branches: dto?.branchCount ?? 0,
    products: dto?.productCount ?? 0,
    cashiers: dto?.cashierCount ?? 0,
  };
}
