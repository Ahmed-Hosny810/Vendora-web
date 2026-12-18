import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymobCheckoutDto } from '../../../../app/core/models/tenant/subscription-payment.dto';
import { PaymobCheckoutService } from '../../../../app/core/services/tenant/paymob-checkout/paymob-checkout.service';
import { SubscriptionPaymentsService } from '../../../../app/core/services/tenant/subscription-payments/subscription-payments.service';

function checkout(overrides: Partial<PaymobCheckoutDto>): PaymobCheckoutDto {
  return {
    paymentId: 'pay-1',
    invoiceId: 'inv-1',
    provider: 'Paymob',
    status: 'Pending',
    checkoutStatus: 'Ready',
    checkoutUrl: 'https://paymob.test/pay',
    checkoutExpiresAt: null,
    retryAfterSeconds: null,
    ...overrides,
  };
}

describe('PaymobCheckoutService', () => {
  const start = vi.fn();
  let service: PaymobCheckoutService;

  beforeEach(() => {
    vi.useFakeTimers();
    start.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: SubscriptionPaymentsService, useValue: { startPaymobCheckout: start } }],
    });
    service = TestBed.inject(PaymobCheckoutService);
  });

  afterEach(() => vi.useRealTimers());

  it('gives the URL at once when the checkout is ready, sending the key it was given', () => {
    start.mockReturnValue(of(checkout({})));
    let url: string | undefined;
    service.getCheckoutUrl('inv-1', 'key-1').subscribe((u) => (url = u));
    expect(url).toBe('https://paymob.test/pay');
    expect(start).toHaveBeenCalledWith({ invoiceId: 'inv-1' }, 'key-1');
  });

  it('waits and asks again while the checkout is Processing, with the same key', () => {
    start
      .mockReturnValueOnce(
        of(checkout({ checkoutStatus: 'Processing', checkoutUrl: null, retryAfterSeconds: 2 })),
      )
      .mockReturnValueOnce(of(checkout({})));
    let url: string | undefined;
    service.getCheckoutUrl('inv-1', 'key-1').subscribe((u) => (url = u));

    expect(url).toBeUndefined();
    vi.advanceTimersByTime(1999);
    expect(start).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(url).toBe('https://paymob.test/pay');
    expect(start.mock.calls.map((c) => c[1])).toEqual(['key-1', 'key-1']);
  });

  it('gives up with an error after too many waits', () => {
    start.mockReturnValue(
      of(checkout({ checkoutStatus: 'PaymentPending', checkoutUrl: null, retryAfterSeconds: 1 })),
    );
    let failed = false;
    service.getCheckoutUrl('inv-1', 'key-1').subscribe({ error: () => (failed = true) });
    vi.advanceTimersByTime(30_000);
    expect(failed).toBe(true);
  });
});
