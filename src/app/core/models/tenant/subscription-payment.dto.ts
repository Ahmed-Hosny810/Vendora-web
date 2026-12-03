// Mirrors Pos.tenant.Application/Features/SubscriptionPayments.
import { PagedRequest } from '../../../shared/models/PagedRequest';
import {
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  PaymobCheckoutStatus,
} from './tenant-statuses';

/** SubscriptionPaymentDto: one payment attempt on an invoice. */
export interface SubscriptionPaymentDto {
  paymentId: string;
  tenantId: string;
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  referenceNumber: string | null;
  provider: PaymentProvider | null;
  providerPaymentReference: string | null;
  providerTransactionId: string | null;
  providerStatus: string | null;
  failureReason: string | null;
  status: PaymentStatus;
  paidAt: string | null;
  createdAt: string;
}

/**
 * PaymobCheckoutDto: the answer to "pay this invoice".
 *  - Ready:          open `checkoutUrl`.
 *  - Processing:     the page is still being created; ask again after `retryAfterSeconds`.
 *  - PaymentPending: a payment may be in progress; ask again after `retryAfterSeconds`.
 * `status` is the payment attempt's own status, not the checkout status.
 */
export interface PaymobCheckoutDto {
  paymentId: string;
  invoiceId: string;
  provider: PaymentProvider;
  status: PaymentStatus;
  checkoutStatus: PaymobCheckoutStatus;
  checkoutUrl: string | null;
  checkoutExpiresAt: string | null;
  retryAfterSeconds: number | null;
}

/**
 * Body of POST /api/v1/payments/paymob/checkout. The idempotency key does NOT go in the
 * body: send it in the `Idempotency-Key` header (the backend rejects the call without it).
 */
export interface StartPaymobCheckoutRequest {
  invoiceId: string;
}

/** RecordManualSubscriptionPaymentCommand. */
export interface RecordManualPaymentRequest {
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  referenceNumber?: string | null;
  markAsCompleted: boolean;
}

export type SubscriptionPaymentOrderKey = 'CreatedAt' | 'PaidAt' | 'Amount' | 'Status';

/** GetSubscriptionPaymentsQueryParameter (query string, dotted `filter.*` keys). */
export interface SubscriptionPaymentQuery extends PagedRequest<SubscriptionPaymentOrderKey> {
  filter?: {
    invoiceId?: string;
    status?: PaymentStatus;
    method?: PaymentMethod;
    provider?: PaymentProvider;
    fromUtc?: string;
    toUtcExclusive?: string;
  };
}
