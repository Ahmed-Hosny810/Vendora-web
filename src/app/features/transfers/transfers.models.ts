/**
 * Where a transfer is:
 * draft (saved, not submitted) → requested → approved → sent → partly → received, or cancelled.
 */
export type TransferStatus =
  | 'draft'
  | 'requested'
  | 'approved'
  | 'sent'
  | 'partly'
  | 'received'
  | 'cancelled';

export interface Transfer {
  id: string;
  /** Short enough to read out: "TRF-9F2C41AB". */
  number: string;
  fromBranchId: string;
  toBranchId: string;
  status: TransferStatus;
  createdAt: Date;
  receivedAt: Date | null;
}

export interface TransferDetails extends Transfer {
  rowVersion: string;
  items: TransferItem[];
}

export interface TransferItem {
  id: string;
  name: string;
  /** "White / Medium", or '' */
  variantName: string;
  sku: string;
  unitSymbol: string;
  allowFractions: boolean;
  quantity: number;
  received: number;
  remaining: number;
  /** What the source branch can send now. */
  available: number;
}

/** Nothing left the source branch yet. */
export function isBeforeSending(status: TransferStatus): boolean {
  return status === 'draft' || status === 'requested' || status === 'approved';
}

/** The goods are between the two branches. */
export function isOnTheWay(status: TransferStatus): boolean {
  return status === 'sent' || status === 'partly';
}
