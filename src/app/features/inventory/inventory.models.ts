/** The product picked in the opening stock form. */
export interface StockProduct {
  id: string;
  name: string;
  /** "Piece" */
  unitName: string;
  /** "pc" */
  unitSymbol: string;
  /** The unit allows quantities like 0.5 (from the unit's settings). */
  allowFractions: boolean;
  /** Its active variants. Empty when the product has none. */
  variants: StockVariant[];
}

export interface StockVariant {
  id: string;
  name: string;
}

/** What the opening stock form sends. variantId is '' when the product has no variants. */
export interface OpeningStockForm {
  branchId: string;
  productId: string;
  variantId: string;
  quantity: number;
  lowStockThreshold: number;
}

// ---------- Inventory list and adjustments ----------

export type StockLevel = 'in' | 'low' | 'out';

/** One tracked item (product or variant) at the branch. */
export interface StockItem {
  /** The stock record: this item at this branch. */
  key: string;
  branchId: string;
  productId: string;
  variantId: string | null;
  name: string;
  /** "White / Medium", or '' */
  variantName: string;
  sku: string;
  unitSymbol: string;
  allowFractions: boolean;
  onHand: number;
  /** Held for sales in progress. Stock can't go below it. */
  reserved: number;
  /** 0 = no low-stock warning. */
  lowStockThreshold: number;
  updatedAt: Date | null;
  /** The version on screen; a new count is only accepted for the stock the user saw. */
  rowVersion: string;
}

export function stockLevel(item: StockItem): StockLevel {
  if (item.onHand <= 0) return 'out';
  return item.lowStockThreshold > 0 && item.onHand <= item.lowStockThreshold ? 'low' : 'in';
}

/** Add (received), remove (damaged, lost…) or set the counted amount. */
export type AdjustKind = 'add' | 'remove' | 'set';

export const ADJUST_REASONS = {
  add: ['received', 'returned', 'found', 'other'],
  remove: ['damaged', 'lost', 'supplierReturn', 'other'],
  set: ['count', 'other'],
} as const satisfies Record<AdjustKind, readonly string[]>;

export type AdjustReason = (typeof ADJUST_REASONS)[AdjustKind][number];

/** What the adjust drawer sends. */
export interface AdjustForm {
  kind: AdjustKind;
  quantity: number;
  reason: AdjustReason;
  note: string;
}

/** The on-hand amount after an adjustment. */
export function afterAdjust(onHand: number, kind: AdjustKind, quantity: number): number {
  const q = Number.isFinite(quantity) ? quantity : 0;
  if (kind === 'add') return onHand + q;
  if (kind === 'remove') return onHand - q;
  return q;
}

/**
 * - 'saved'
 * - 'notEnough': it would go below what is held for sales in progress (or below zero)
 * - 'changed': something else changed the stock in the meantime
 * - 'failed': anything else
 */
export type AdjustResult = 'saved' | 'notEnough' | 'changed' | 'failed';

// ---------- Stock change history ----------

/**
 * Why the count changed: the opening count, a sale, a customer return,
 * a manual adjustment (with its reason), or a transfer between branches.
 */
export type MovementKind =
  | 'opening'
  | 'sale'
  | 'return'
  | 'adjustment'
  | 'transferIn'
  | 'transferOut';

/** The kinds that can be filtered by. */
export const MOVEMENT_KINDS: readonly MovementKind[] = [
  'sale',
  'return',
  'adjustment',
  'transferIn',
  'transferOut',
  'opening',
];

/** One change to an item's count at a branch. */
export interface StockMovement {
  id: string;
  at: Date;
  kind: MovementKind;
  /** +12 (in) or −3 (out). For a "set" count: the difference it made. */
  change: number;
  /** On hand right after this change. */
  balanceAfter: number;
  /** Adjustments only. */
  reason: AdjustReason | null;
  /** What was typed with an adjustment ('' = nothing). */
  note: string;
  /** Sales: the sale, to open its receipt. */
  saleId: string | null;
  /** Transfers in and out: the transfer, to open it. */
  transferId: string | null;
}
