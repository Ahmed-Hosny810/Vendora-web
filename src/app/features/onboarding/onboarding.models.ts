import { BusinessType } from '../../core/models';

/** Step 1. `type` is '' until the owner picks one. */
export interface BusinessDetails {
  nameEn: string;
  nameAr: string;
  type: BusinessType | '';
  inventory: 'track' | 'none';
}

/** The first invoice, shown on step 4. */
export interface OnboardingInvoice {
  number: string;
  businessName: string;
  planName: string;
  /** Amount due in EGP. */
  amount: number;
}

/** What the payment-status page shows after Paymob sends the owner back. */
export type PaymentStatus = 'waiting' | 'failed' | 'activating' | 'active';

/** Welcome checklist, in order. 'stock' only appears when inventory is tracked. */
export const CHECKLIST_KEYS = [
  'branch',
  'terminal',
  'products',
  'stock',
  'employees',
  'shift',
  'sale',
] as const;

export type ChecklistKey = (typeof CHECKLIST_KEYS)[number];
