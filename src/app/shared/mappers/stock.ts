import { ProductDto } from '../../core/models/catalog/product.dto';
import { UnitDto } from '../../core/models/catalog/catalog.dto';
import {
  AdjustmentKindDto,
  AdjustmentReasonDto,
  OpeningStockRequest,
  QuickAdjustmentRequest,
  StockListItemDto,
  StockMovementDto,
  StockMovementTypeDto,
} from '../../core/models/inventory/stock.dto';
import {
  AdjustForm,
  AdjustKind,
  AdjustReason,
  MovementKind,
  OpeningStockForm,
  StockItem,
  StockMovement,
  StockProduct,
} from '../../features/inventory/inventory.models';

export function toStockItem(dto: StockListItemDto): StockItem {
  return {
    key: dto.id,
    branchId: dto.branchId,
    productId: dto.productId,
    variantId: dto.productVariantId,
    name: dto.productNameEn,
    variantName: dto.variantName ?? '',
    sku: dto.sku ?? '',
    unitSymbol: dto.unitSymbol,
    allowFractions: dto.isDecimalAllowed,
    onHand: dto.quantityOnHand,
    reserved: dto.quantityReserved,
    lowStockThreshold: dto.lowStockThreshold,
    updatedAt: new Date(asUtc(dto.updatedAt ?? dto.createdAt)),
    rowVersion: dto.rowVersion,
  };
}

/** The backend sends UTC times without a "Z", which the browser would read as local time. */
function asUtc(time: string): string {
  return /(Z|[+-]\d\d:\d\d)$/.test(time) ? time : time + 'Z';
}

/** The picked product with what the opening stock form needs: its unit and its active variants. */
export function toStockProduct(dto: ProductDto, units: UnitDto[]): StockProduct {
  return {
    id: dto.id,
    name: dto.nameEn,
    unitName: dto.unitName ?? '',
    unitSymbol: dto.unitSymbol ?? '',
    allowFractions: units.find((u) => u.id === dto.unitId)?.isDecimalAllowed ?? false,
    variants: dto.variants
      .filter((v) => v.status === 'Active')
      .map((v) => ({ id: v.id, name: v.name })),
  };
}

export function toOpeningStockRequest(
  form: OpeningStockForm,
  requestId: string,
): OpeningStockRequest {
  return {
    requestId,
    branchId: form.branchId,
    productId: form.productId,
    productVariantId: form.variantId || null,
    quantity: form.quantity,
    lowStockThreshold: form.lowStockThreshold,
  };
}

const KINDS: Record<AdjustKind, AdjustmentKindDto> = {
  add: 'Add',
  remove: 'Remove',
  set: 'SetCount',
};

const REASONS: Record<AdjustReason, AdjustmentReasonDto> = {
  received: 'Received',
  returned: 'CustomerReturn',
  found: 'Found',
  damaged: 'Damaged',
  lost: 'Lost',
  supplierReturn: 'SupplierReturn',
  count: 'Count',
  other: 'Other',
};

/** The server does the maths: it gets "5 more", not the new total. */
export function toQuickAdjustmentRequest(
  item: StockItem,
  form: AdjustForm,
  requestId: string,
): QuickAdjustmentRequest {
  return {
    requestId,
    branchId: item.branchId,
    productId: item.productId,
    productVariantId: item.variantId,
    kind: KINDS[form.kind],
    quantity: form.quantity,
    reason: REASONS[form.reason],
    note: form.note.trim() || null,
    rowVersion: form.kind === 'set' ? item.rowVersion : null,
  };
}

const MOVEMENTS: Record<StockMovementTypeDto, MovementKind> = {
  OpeningStock: 'opening',
  Sale: 'sale',
  Return: 'return',
  Adjustment: 'adjustment',
  TransferIn: 'transferIn',
  TransferOut: 'transferOut',
};

/** The backend's word for a kind, to filter by it. */
export function toMovementType(kind: MovementKind): StockMovementTypeDto {
  const types = Object.keys(MOVEMENTS) as StockMovementTypeDto[];
  return types.find((type) => MOVEMENTS[type] === kind)!;
}

export function toStockMovement(dto: StockMovementDto): StockMovement {
  const kind = MOVEMENTS[dto.movementType];
  const reasons = Object.keys(REASONS) as AdjustReason[];
  const reason = reasons.find((r) => REASONS[r] === dto.reason) ?? null;
  return {
    id: dto.id,
    at: new Date(asUtc(dto.createdAt)),
    kind,
    change: dto.quantityDelta,
    balanceAfter: dto.afterQty,
    reason,
    // A draft adjustment's reason is free text, so it is shown as written.
    note: [reason ? null : dto.reason, dto.note].filter(Boolean).join(' · '),
    saleId: kind === 'sale' ? dto.referenceId : null,
  };
}
