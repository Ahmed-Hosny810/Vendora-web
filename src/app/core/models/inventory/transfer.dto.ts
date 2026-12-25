export type TransferStatusDto =
  | 'Draft'
  | 'Requested'
  | 'Approved'
  | 'Dispatched'
  | 'PartiallyReceived'
  | 'Received'
  | 'Cancelled';

/** StockTransferDto: goods moving from one branch to another. */
export interface TransferDto {
  id: string;
  /** "TRF-" and 32 letters and digits. */
  transferNumber: string;
  fromBranchId: string;
  toBranchId: string;
  status: TransferStatusDto;
  requestedByUserId: string;
  approvedByUserId: string | null;
  createdAt: string;
  updatedAt: string | null;
  receivedAt: string | null;
}

/** StockTransferDetailsDto */
export interface TransferDetailsDto extends TransferDto {
  rowVersion: string;
  items: TransferItemDto[];
}

/** StockTransferItemDetailsDto */
export interface TransferItemDto {
  id: string;
  productId: string;
  productVariantId: string | null;
  productNameEn: string;
  variantName: string | null;
  sku: string | null;
  unitSymbol: string;
  isDecimalAllowed: boolean;
  quantity: number;
  receivedQuantity: number;
  remainingQuantity: number;
  /** What the source branch can send now. null when it never had this item. */
  availableAtSource: number | null;
}

export interface TransferFilter {
  fromBranchId?: string;
  toBranchId?: string;
  status?: TransferStatusDto;
}

/** CreateStockTransferDraftCommand */
export interface CreateTransferRequest {
  fromBranchId: string;
  toBranchId: string;
  items: { productId: string; productVariantId: string | null; quantity: number }[];
}

/** Request, approve, dispatch and cancel all take the same. */
export interface TransferStepRequest {
  transferId: string;
  /** The version the user saw. */
  rowVersion: string;
}

/** ReceiveStockTransferCommand */
export interface ReceiveTransferRequest extends TransferStepRequest {
  /** One key per receipt: sending the same one again never adds the stock twice. */
  idempotencyKey: string;
  items: { transferItemId: string; quantity: number }[];
}
