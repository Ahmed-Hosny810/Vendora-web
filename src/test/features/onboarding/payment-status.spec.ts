import { describe, expect, it } from 'vitest';
import {
  isWaitingForToken,
  PaymentSnapshot,
  toPaymentStatus,
} from '../../../app/features/onboarding/payment-status/payment-status';

function snapshot(
  invoice: 'Unpaid' | 'Paid' | null,
  payment: 'Pending' | 'Failed' | 'Completed' | null,
  tenant: 'Pending' | 'Active',
  hasAccess: boolean,
): PaymentSnapshot {
  return {
    invoice: invoice ? ({ status: invoice } as PaymentSnapshot['invoice']) : undefined,
    payment: payment ? ({ status: payment } as PaymentSnapshot['payment']) : undefined,
    tenant: { status: tenant } as PaymentSnapshot['tenant'],
    hasAccess,
  };
}

describe('toPaymentStatus', () => {
  it('waits while the invoice is unpaid and no payment failed', () => {
    expect(toPaymentStatus(snapshot('Unpaid', null, 'Pending', false))).toBe('waiting');
    expect(toPaymentStatus(snapshot('Unpaid', 'Pending', 'Pending', false))).toBe('waiting');
  });

  it('fails when the newest payment failed and the invoice is still unpaid', () => {
    expect(toPaymentStatus(snapshot('Unpaid', 'Failed', 'Pending', false))).toBe('failed');
  });

  it('is activating when the invoice is paid but the business is not active yet', () => {
    expect(toPaymentStatus(snapshot('Paid', 'Completed', 'Pending', false))).toBe('activating');
  });

  it('is activating while the token still denies access', () => {
    expect(toPaymentStatus(snapshot('Paid', 'Completed', 'Active', false))).toBe('activating');
  });

  it('is active only when paid, active and the token allows access', () => {
    expect(toPaymentStatus(snapshot('Paid', 'Completed', 'Active', true))).toBe('active');
  });

  it('a failed attempt never hides a paid invoice', () => {
    expect(toPaymentStatus(snapshot('Paid', 'Failed', 'Active', true))).toBe('active');
  });
});

describe('isWaitingForToken', () => {
  it('is true only when everything is done except the token', () => {
    expect(isWaitingForToken(snapshot('Paid', 'Completed', 'Active', false))).toBe(true);
    expect(isWaitingForToken(snapshot('Paid', 'Completed', 'Pending', false))).toBe(false);
    expect(isWaitingForToken(snapshot('Paid', 'Completed', 'Active', true))).toBe(false);
  });
});
