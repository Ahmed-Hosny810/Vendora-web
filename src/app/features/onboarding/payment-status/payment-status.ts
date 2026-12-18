import { PaymentStatusDto } from '../../../core/models/tenant/subscription-payment.dto';
import { PaymentStatus } from '../onboarding.models';

/** What the page knows after one read of the status endpoint. */
export interface PaymentSnapshot {
  status: PaymentStatusDto;
  /** The signed-in token already says the business may be used (business_access). */
  hasAccess: boolean;
}

/** Ask every 2 s while the owner has just paid, then every 5 s, and stop after 2 minutes. */
export const POLL_FAST_MS = 2000;
export const POLL_SLOW_MS = 5000;
export const POLL_FAST_PHASE_MS = 30_000;
export const POLL_GIVE_UP_MS = 120_000;

/** The access flag in the token can lag the payment by ~30 s: refresh it at most this often. */
export const TOKEN_REFRESH_MS = 5000;

/** The invoice is paid and the business is active: only the token may still be behind. */
export function isPaidAndActive(status: PaymentStatusDto): boolean {
  return status.invoiceStatus === 'Paid' && status.tenantStatus === 'Active';
}

/**
 * Which screen to draw. Never "active" just because the owner came back from Paymob: the
 * invoice must be Paid, the business Active, and the token must already allow access.
 */
export function toPaymentStatus(s: PaymentSnapshot): PaymentStatus {
  if (s.status.invoiceStatus === 'Paid') {
    return isPaidAndActive(s.status) && s.hasAccess ? 'active' : 'activating';
  }
  return s.status.paymentStatus === 'Failed' ? 'failed' : 'waiting';
}

/**
 * How long to wait before asking again, or null to stop. `failed` and `active` are final
 * (the owner leaves this screen); after the give-up time the "Check again" button takes over.
 */
export function nextPollDelay(elapsedMs: number, current: PaymentStatus): number | null {
  if (current === 'failed' || current === 'active') return null;
  if (elapsedMs >= POLL_GIVE_UP_MS) return null;
  return elapsedMs < POLL_FAST_PHASE_MS ? POLL_FAST_MS : POLL_SLOW_MS;
}
