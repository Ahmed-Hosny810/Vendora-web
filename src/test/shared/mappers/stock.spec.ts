import { describe, expect, it } from 'vitest';
import { ProductDto } from '../../../app/core/models/catalog/product.dto';
import { UnitDto } from '../../../app/core/models/catalog/catalog.dto';
import { StockListItemDto } from '../../../app/core/models/inventory/stock.dto';
import { toOpeningStockRequest, toStockItem, toStockProduct } from '../../../app/shared/mappers/stock';

const row = {
  id: 's-1',
  productId: 'p-1',
  productVariantId: null,
  productNameEn: 'Rice',
  variantName: null,
  sku: null,
  unitSymbol: 'kg',
  isDecimalAllowed: true,
  quantityOnHand: 2.5,
  lowStockThreshold: 5,
  createdAt: '2026-12-22T10:00:00',
  updatedAt: null,
} as StockListItemDto;

describe('toStockItem', () => {
  it('maps a row, with empty text for what is missing', () => {
    expect(toStockItem(row)).toMatchObject({
      key: 's-1',
      name: 'Rice',
      variantName: '',
      sku: '',
      onHand: 2.5,
      allowFractions: true,
    });
  });

  it('reads the server times as UTC, with or without a zone', () => {
    expect(toStockItem(row).updatedAt?.toISOString()).toBe('2026-12-22T10:00:00.000Z');
    const updated = { ...row, updatedAt: '2026-12-22T11:00:00Z' };
    expect(toStockItem(updated).updatedAt?.toISOString()).toBe('2026-12-22T11:00:00.000Z');
  });
});

describe('toStockProduct', () => {
  it('takes fractions from the unit, and only active variants', () => {
    const product = toStockProduct(
      {
        id: 'p-1',
        nameEn: 'Rice',
        unitId: 'u-1',
        unitName: 'Kilogram',
        unitSymbol: 'kg',
        variants: [
          { id: 'v-1', name: 'Small', status: 'Active' },
          { id: 'v-2', name: 'Old', status: 'Inactive' },
        ],
      } as ProductDto,
      [{ id: 'u-1', isDecimalAllowed: true } as UnitDto],
    );
    expect(product.allowFractions).toBe(true);
    expect(product.variants).toEqual([{ id: 'v-1', name: 'Small' }]);
  });
});

describe('toOpeningStockRequest', () => {
  it('sends no variant as null', () => {
    const form = { branchId: 'b', productId: 'p', variantId: '', quantity: 3, lowStockThreshold: 0 };
    expect(toOpeningStockRequest(form, 'r-1')).toEqual({
      requestId: 'r-1',
      branchId: 'b',
      productId: 'p',
      productVariantId: null,
      quantity: 3,
      lowStockThreshold: 0,
    });
  });
});
