import { Injectable } from '@angular/core';

/** Which screen should show the result when Paymob sends the browser back. */
export type PaymentFlow = 'onboarding' | 'billing';

const KEY = 'vendora.paymentFlow';
const INVOICE_KEY = 'vendora.paymentInvoice';

/**
 * A note left just before the browser leaves for Paymob, read when it comes back to
 * /payment/result. It only chooses which page draws the result; it carries nothing secret.
 * It lives in sessionStorage, so it is gone if the return opens in a new tab: the return guard
 * then falls back to the business's status.
 */
@Injectable({ providedIn: 'root' })
export class PaymentReturnService {
  /** `invoiceId` lets the result page ask about the invoice that was paid, not just the newest. */
  set(flow: PaymentFlow, invoiceId?: string): void {
    try {
      sessionStorage.setItem(KEY, flow);
      if (invoiceId) sessionStorage.setItem(INVOICE_KEY, invoiceId);
      else sessionStorage.removeItem(INVOICE_KEY);
    } catch {
      // storage blocked: the guard falls back to the business's status
    }
  }

  get(): PaymentFlow | null {
    try {
      const value = sessionStorage.getItem(KEY);
      return value === 'onboarding' || value === 'billing' ? value : null;
    } catch {
      return null;
    }
  }

  /** The invoice that was being paid, or null (new tab, storage blocked). */
  invoiceId(): string | null {
    try {
      return sessionStorage.getItem(INVOICE_KEY);
    } catch {
      return null;
    }
  }

  clear(): void {
    try {
      sessionStorage.removeItem(KEY);
      sessionStorage.removeItem(INVOICE_KEY);
    } catch {
      // nothing to clear
    }
  }
}
