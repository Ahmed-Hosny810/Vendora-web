/** InStock, Low and Out: every item is in exactly one. */
export type StockLevelDto = 'InStock' | 'Low' | 'Out';

/** StockListItemDto: one item's stock at one branch. */
export interface StockListItemDto {
  id: string;
  branchId: string;
  productId: string;
  productVariantId: string | null;
  productNameEn: string;
  productNameAr: string | null;
  variantName: string | null;
  /** The variant's SKU when there is a variant, otherwise the product's. */
  sku: string | null;
  unitSymbol: string;
  isDecimalAllowed: boolean;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  lowStockThreshold: number;
  /** Changes with every change to the stock; sent back when changing it. */
  rowVersion: string;
  createdAt: string;
  updatedAt: string | null;
}

/** StockSummaryDto: a branch's counts. */
export interface StockSummaryDto {
  totalCount: number;
  lowCount: number;
  outCount: number;
}

/** What the stock list can filter by. Leave a field out to not filter by it. */
export interface StockFilter {
  branchId?: string;
  productId?: string;
  productVariantId?: string;
  /** Part of a product name, a variant name or a SKU. */
  search?: string;
  level?: StockLevelDto;
}

/** Kinds and reasons are fixed words on the backend (QuickAdjustmentKind, QuickAdjustmentReason). */
export type AdjustmentKindDto = 'Add' | 'Remove' | 'SetCount';
export type AdjustmentReasonDto =
  | 'Received'
  | 'CustomerReturn'
  | 'Found'
  | 'Damaged'
  | 'Lost'
  | 'SupplierReturn'
  | 'Count'
  | 'Other';

/** QuickStockAdjustmentCommand. */
export interface QuickAdjustmentRequest {
  /** One id per attempt: sending the same one again never changes the stock twice. */
  requestId: string;
  branchId: string;
  productId: string;
  productVariantId: string | null;
  kind: AdjustmentKindDto;
  /** What came in or went out, or what was counted (SetCount). */
  quantity: number;
  reason: AdjustmentReasonDto;
  note: string | null;
  /** The version the user saw. Only sent for SetCount. */
  rowVersion: string | null;
}

export type StockMovementTypeDto =
  | 'OpeningStock'
  | 'Sale'
  | 'Return'
  | 'Adjustment'
  | 'TransferOut'
  | 'TransferIn';

/** StockMovementDto: one change of an item's stock at a branch. */
export interface StockMovementDto {
  id: string;
  branchId: string;
  productId: string;
  productVariantId: string | null;
  movementType: StockMovementTypeDto;
  quantityDelta: number;
  beforeQty: number;
  afterQty: number;
  referenceType: string;
  /** What caused it: the sale, the return, the adjustment… */
  referenceId: string;
  /** Adjustments only. A fixed word, or free text from a draft adjustment. */
  reason: string | null;
  note: string | null;
  lowStockThreshold: number | null;
  createdByUserId: string;
  createdAt: string;
}

export interface StockMovementFilter {
  branchId: string;
  productId: string;
  productVariantId?: string;
  movementType?: StockMovementTypeDto;
}

/** UpdateStockThresholdCommand: when to warn that an item is low at a branch. */
export interface StockThresholdRequest {
  branchId: string;
  productId: string;
  productVariantId: string | null;
  /** 0 = no warning. */
  lowStockThreshold: number;
  /** The version the user saw. */
  rowVersion: string;
}

/** AddOpeningStockCommand. */
export interface OpeningStockRequest {
  /** One id per attempt: sending the same one again never counts the stock twice. */
  requestId: string;
  branchId: string;
  productId: string;
  productVariantId: string | null;
  quantity: number;
  lowStockThreshold: number;
}
