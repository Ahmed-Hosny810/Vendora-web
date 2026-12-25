import {
  CreateTransferRequest,
  TransferDetailsDto,
  TransferDto,
  TransferStatusDto,
} from '../../core/models/inventory/transfer.dto';
import { StockItem } from '../../features/inventory/inventory.models';
import {
  Transfer,
  TransferDetails,
  TransferStatus,
} from '../../features/transfers/transfers.models';
import { asUtc } from '../utils/as-utc';

const STATUSES: Record<TransferStatusDto, TransferStatus> = {
  Draft: 'draft',
  Requested: 'requested',
  Approved: 'approved',
  Dispatched: 'sent',
  PartiallyReceived: 'partly',
  Received: 'received',
  Cancelled: 'cancelled',
};

/** The backend's word for a status, to filter by it. */
export function toTransferStatusDto(status: TransferStatus): TransferStatusDto {
  const all = Object.keys(STATUSES) as TransferStatusDto[];
  return all.find((dto) => STATUSES[dto] === status)!;
}

export function toTransfer(dto: TransferDto): Transfer {
  return {
    id: dto.id,
    // "TRF-" and the first 8 of its 32 letters and digits.
    number: dto.transferNumber.slice(0, 12).toUpperCase(),
    fromBranchId: dto.fromBranchId,
    toBranchId: dto.toBranchId,
    status: STATUSES[dto.status],
    createdAt: new Date(asUtc(dto.createdAt)),
    receivedAt: dto.receivedAt ? new Date(asUtc(dto.receivedAt)) : null,
  };
}

export function toTransferDetails(dto: TransferDetailsDto): TransferDetails {
  return {
    ...toTransfer(dto),
    rowVersion: dto.rowVersion,
    items: dto.items.map((x) => ({
      id: x.id,
      name: x.productNameEn,
      variantName: x.variantName ?? '',
      sku: x.sku ?? '',
      unitSymbol: x.unitSymbol,
      allowFractions: x.isDecimalAllowed,
      quantity: x.quantity,
      received: x.receivedQuantity,
      remaining: x.remainingQuantity,
      available: x.availableAtSource ?? 0,
    })),
  };
}

export function toCreateTransferRequest(form: {
  fromId: string;
  toId: string;
  lines: { item: StockItem; quantity: number }[];
}): CreateTransferRequest {
  return {
    fromBranchId: form.fromId,
    toBranchId: form.toId,
    items: form.lines.map(({ item, quantity }) => ({
      productId: item.productId,
      productVariantId: item.variantId,
      quantity,
    })),
  };
}
