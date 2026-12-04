/**
 * The string values the Tenant service uses (Pos.tenant.Domain/Constants).
 * Spelled exactly as the backend sends and expects them.
 */
export type TenantStatus = 'Pending' | 'Active' | 'Suspended' | 'Cancelled';

export type TenantSubscriptionStatus = 'Pending' | 'Active' | 'PastDue' | 'Expired' | 'Cancelled';

export type InvoiceStatus = 'Unpaid' | 'Paid' | 'Overdue' | 'Cancelled';

export type PaymentStatus = 'Pending' | 'Completed' | 'Failed' | 'Refunded';

export type PaymentMethod = 'Cash' | 'BankTransfer' | 'OnlineCard' | 'Wallet';

export type PaymentProvider = 'Paymob' | 'Manual';

/** What the checkout endpoint tells the frontend to do. */
export type PaymobCheckoutStatus = 'Ready' | 'Processing' | 'PaymentPending';

export type TenantInventoryMode = 'TrackStock' | 'NoStockTracking';
