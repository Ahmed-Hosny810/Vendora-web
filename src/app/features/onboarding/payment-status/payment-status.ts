import { SubscriptionInvoiceDto } from '../../../core/models/tenant/subscription-invoice.dto';
import { SubscriptionPaymentDto } from '../../../core/models/tenant/subscription-payment.dto';
import { TenantDto } from '../../../core/models/tenant/tenant.dto';
import { PaymentStatus } from '../onboarding.models';

/** What the page knows after reading the API. */
export interface PaymentSnapshot {
  invoice: SubscriptionInvoiceDto | undefined;
  /** The newest payment attempt on that invoice, if any. */
  payment: SubscriptionPaymentDto | undefined;
  tenant: TenantDto;
  /** The signed-in token already says the business may be used (business_access). */
  hasAccess: boolean;
}

/**
 * Which screen to draw. Never "active" just because the owner came back from Paymob: the
 * invoice must be Paid, the business Active, and the token must already allow access.
 */
export function toPaymentStatus(s: PaymentSnapshot): PaymentStatus {
  if (s.invoice?.status === 'Paid') {
    return s.tenant.status === 'Active' && s.hasAccess ? 'active' : 'activating';
  }
  return s.payment?.status === 'Failed' ? 'failed' : 'waiting';
}

/** Paid and Active, only the token is behind: the page should refresh the token and look again. */
export function isWaitingForToken(s: PaymentSnapshot): boolean {
  return s.invoice?.status === 'Paid' && s.tenant.status === 'Active' && !s.hasAccess;
}
