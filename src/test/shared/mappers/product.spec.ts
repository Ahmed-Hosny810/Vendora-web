import { describe, expect, it } from 'vitest';
import { ProductDto, ProductImageDto } from '../../../app/core/models/catalog/product.dto';
import { toProduct, toProductForm, toProductListItem, toProductRequest } from '../../../app/shared/mappers/product';

const image = (imageUrl: string, sortOrder: number, isMain: boolean): ProductImageDto => ({
  id: imageUrl,
  tenantId: 't-1',
  productId: 'p-1',
  imageUrl,
  sortOrder,
  isMain,
  createdAt: '',
});

const dto: ProductDto = {
  id: 'p-1',
  tenantId: 't-1',
  categoryId: 'c-1',
  categoryNameEn: 'Drinks',
  categoryNameAr: null,
  nameAr: null,
  nameEn: 'Coffee',
  sku: null,
  barcode: '622',
  costPrice: null,
  sellingPrice: 60,
  taxRateId: 'r-1',
  taxRateName: 'VAT',
  taxRateValue: 14,
  unitId: 'u-1',
  unitName: 'Piece',
  unitSymbol: 'pc',
  trackInventory: true,
  status: 'Inactive',
  createdAt: '',
  updatedAt: null,
  variants: [],
  images: [],
};

describe('toProduct', () => {
  it('turns nulls into empty text, keeps a hidden cost as null', () => {
    const product = toProduct(dto);
    expect(product).toMatchObject({
      nameAr: '',
      sku: '',
      costPrice: null,
      taxRateName: 'VAT (14%)',
      active: false,
      imageUrl: null,
    });
  });

  it('shows the main image, else the first by sort order', () => {
    const images = [image('b', 2, false), image('a', 1, false)];
    expect(toProduct({ ...dto, images }).imageUrl).toBe('a');
    expect(toProduct({ ...dto, images: [...images, image('main', 3, true)] }).imageUrl).toBe('main');
  });
});

describe('toProductListItem', () => {
  it('maps a search row', () => {
    const item = toProductListItem({
      id: 'p-1',
      nameAr: null,
      nameEn: 'Coffee',
      sku: 'C-1',
      barcode: null,
      categoryNameAr: null,
      categoryNameEn: 'Drinks',
      costPrice: 40,
      sellingPrice: 60,
      trackInventory: false,
      status: 'Active',
      variantCount: 2,
      mainImageUrl: 'main.jpg',
    });
    expect(item).toEqual({
      id: 'p-1',
      nameEn: 'Coffee',
      nameAr: '',
      sku: 'C-1',
      barcode: '',
      categoryName: 'Drinks',
      price: 60,
      cost: 40,
      trackInventory: false,
      active: true,
      variantCount: 2,
      imageUrl: 'main.jpg',
    });
  });
});

describe('toProductRequest', () => {
  it('trims, and sends blank optional fields as null', () => {
    const form = { ...toProductForm(toProduct(dto)), nameEn: ' Coffee ', nameAr: ' ', sku: ' ' };
    expect(toProductRequest(form)).toEqual({
      categoryId: 'c-1',
      nameAr: null,
      nameEn: 'Coffee',
      sku: null,
      barcode: '622',
      costPrice: 0,
      sellingPrice: 60,
      taxRateId: 'r-1',
      unitId: 'u-1',
      trackInventory: true,
    });
  });
});
