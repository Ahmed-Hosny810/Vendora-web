import { describe, expect, it } from 'vitest';
import {
  isPaidAndActive,
  nextPollDelay,
  PaymentSnapshot,
  POLL_FAST_MS,
  POLL_FAST_PHASE_MS,
  POLL_GIVE_UP_MS,
  POLL_SLOW_MS,
  toPaymentStatus,
} from '../../../app/features/onboarding/payment-status/payment-status';

type Dto = PaymentSnapshot['status'];

function snapshot(
  invoiceStatus: Dto['invoiceStatus'],
  paymentStatus: Dto['paymentStatus'],
  tenantStatus: Dto['tenantStatus'],
  hasAccess: boolean,
): PaymentSnapshot {
  return {
    status: { invoiceId: invoiceStatus ? 'inv-1' : null, invoiceStatus, paymentStatus, tenantStatus },
    hasAccess,
  };
}

describe('toPaymentStatus', () => {
  it('waits while the invoice is unpaid and no payment failed', () => {
    expect(toPaymentStatus(snapshot('Unpaid', null, 'Pending', false))).toBe('waiting');
    expect(toPaymentStatus(snapshot('Unpaid', 'Pending', 'Pending', false))).toBe('waiting');
  });

  it('waits when the business has no invoice yet', () => {
    expect(toPaymentStatus(snapshot(null, null, 'Pending', false))).toBe('waiting');
  });

  it('fails when the newest payment failed and the invoice is still unpaid', () => {
    expect(toPaymentStatus(snapshot('Unpaid', 'Failed', 'Pending', false))).toBe('failed');
  });

  it('is activating when the invoice is paid but the business is not active yet', () => {
    expect(toPaymentStatus(snapshot('Paid', null, 'Pending', false))).toBe('activating');
  });

  it('is activating while the token still denies access', () => {
    expect(toPaymentStatus(snapshot('Paid', null, 'Active', false))).toBe('activating');
  });

  it('is active only when paid, active and the token allows access', () => {
    expect(toPaymentStatus(snapshot('Paid', null, 'Active', true))).toBe('active');
  });

  it('a paid invoice is never shown as failed', () => {
    expect(toPaymentStatus(snapshot('Paid', 'Failed', 'Active', true))).toBe('active');
  });
});

describe('isPaidAndActive', () => {
  it('is true only for a paid invoice and an active business', () => {
    expect(isPaidAndActive(snapshot('Paid', null, 'Active', false).status)).toBe(true);
    expect(isPaidAndActive(snapshot('Paid', null, 'Pending', false).status)).toBe(false);
    expect(isPaidAndActive(snapshot('Unpaid', null, 'Active', false).status)).toBe(false);
  });
});

describe('nextPollDelay', () => {
  it('asks fast at first, then slower', () => {
    expect(nextPollDelay(0, 'waiting')).toBe(POLL_FAST_MS);
    expect(nextPollDelay(POLL_FAST_PHASE_MS - 1, 'activating')).toBe(POLL_FAST_MS);
    expect(nextPollDelay(POLL_FAST_PHASE_MS, 'waiting')).toBe(POLL_SLOW_MS);
  });

  it('stops after the give-up time', () => {
    expect(nextPollDelay(POLL_GIVE_UP_MS - 1, 'waiting')).toBe(POLL_SLOW_MS);
    expect(nextPollDelay(POLL_GIVE_UP_MS, 'waiting')).toBeNull();
  });

  it('stops as soon as the result is final', () => {
    expect(nextPollDelay(0, 'failed')).toBeNull();
    expect(nextPollDelay(0, 'active')).toBeNull();
  });
});
