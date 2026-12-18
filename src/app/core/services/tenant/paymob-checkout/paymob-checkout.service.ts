import { inject, Injectable } from '@angular/core';
import { defer, EMPTY, expand, filter, map, Observable, switchMap, take, throwError, timer } from 'rxjs';

import { PaymobCheckoutDto } from '../../../models/tenant/subscription-payment.dto';
import { SubscriptionPaymentsService } from '../subscription-payments/subscription-payments.service';

/** How many times "wait and ask again" repeats before giving up. */
export const CHECKOUT_MAX_RETRIES = 10;
/** Used when the server doesn't say how long to wait. */
export const CHECKOUT_DEFAULT_RETRY_SECONDS = 3;

/**
 * Gets the Paymob checkout address for an invoice. "Processing" and "PaymentPending" mean the
 * page is not ready yet, so it asks again after the wait the server gives. Every ask carries
 * the same idempotency key, so the backend never starts a second payment for one click.
 *
 * Used by Billing (renewals, later invoices). The onboarding invoice page has its own copy.
 */
@Injectable({ providedIn: 'root' })
export class PaymobCheckoutService {
  private readonly payments = inject(SubscriptionPaymentsService);

  /** Emits the checkout URL once and completes; errors when it never becomes ready. */
  getCheckoutUrl(invoiceId: string, idempotencyKey: string): Observable<string> {
    const ask = () =>
      defer(() => this.payments.startPaymobCheckout({ invoiceId }, idempotencyKey));

    return ask().pipe(
      expand((checkout, index) => {
        if (isReady(checkout)) return EMPTY;
        if (index >= CHECKOUT_MAX_RETRIES) {
          return throwError(() => new Error('Checkout was not ready in time.'));
        }
        const seconds = checkout.retryAfterSeconds ?? CHECKOUT_DEFAULT_RETRY_SECONDS;
        return timer(seconds * 1000).pipe(switchMap(ask));
      }),
      filter(isReady),
      take(1),
      map((checkout) => checkout.checkoutUrl as string),
    );
  }
}

function isReady(checkout: PaymobCheckoutDto): boolean {
  return checkout.checkoutStatus === 'Ready' && !!checkout.checkoutUrl;
}
