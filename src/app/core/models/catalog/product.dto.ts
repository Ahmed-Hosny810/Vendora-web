import { CatalogStatus } from './catalog.dto';

/** ProductListItemDto: one row of the product search. */
export interface ProductListItemDto {
  id: string;
  nameAr: string | null;
  nameEn: string;
  sku: string | null;
  barcode: string | null;
  categoryNameAr: string | null;
  categoryNameEn: string;
  /** Null when the user may not see cost (cashiers). */
  costPrice: number | null;
  sellingPrice: number;
  trackInventory: boolean;
  status: CatalogStatus;
  variantCount: number;
  mainImageUrl: string | null;
}

/** ProductVariantDto. */
export interface ProductVariantDto {
  id: string;
  productId: string;
  sku: string | null;
  barcode: string | null;
  name: string;
  sellingPrice: number;
  costPrice: number | null;
  optionKey1: string | null;
  optionValue1: string | null;
  optionKey2: string | null;
  optionValue2: string | null;
  status: CatalogStatus;
  createdAt: string;
  updatedAt: string | null;
}

/** CreateProductVariantCommand adds `productId`; UpdateProductVariantCommand adds `variantId`. */
export interface SaveVariantRequest {
  sku: string | null;
  barcode: string | null;
  name: string;
  sellingPrice: number;
  costPrice: number;
  optionKey1: string | null;
  optionValue1: string | null;
  optionKey2: string | null;
  optionValue2: string | null;
}

/** ProductImageDto. */
export interface ProductImageDto {
  id: string;
  tenantId: string;
  productId: string;
  imageUrl: string;
  sortOrder: number;
  isMain: boolean;
  createdAt: string;
}

/** StartProductImageUploadResponse. */
export interface StartImageUploadResponse {
  uploadSessionId: string;
  /** A signed Azure address that accepts this one file, for a few minutes. */
  uploadUrl: string;
  expiresAt: string;
}

/** ProductDto: one product with its variants and images. */
export interface ProductDto {
  id: string;
  tenantId: string;
  categoryId: string;
  categoryNameEn: string | null;
  categoryNameAr: string | null;
  nameAr: string | null;
  nameEn: string;
  sku: string | null;
  barcode: string | null;
  costPrice: number | null;
  sellingPrice: number;
  taxRateId: string;
  taxRateName: string | null;
  taxRateValue: number | null;
  unitId: string;
  unitName: string | null;
  unitSymbol: string | null;
  trackInventory: boolean;
  status: CatalogStatus;
  createdAt: string;
  updatedAt: string | null;
  variants: ProductVariantDto[];
  images: ProductImageDto[];
}

/** What the product search can filter by. Leave a field out to not filter by it. */
export interface ProductFilter {
  /** Part of a name, SKU or barcode. */
  search?: string;
  status?: CatalogStatus;
  trackInventory?: boolean;
}

/** CreateProductCommand. Update adds `productId` (in the body, not the URL). */
export interface SaveProductRequest {
  categoryId: string;
  nameAr: string | null;
  nameEn: string;
  sku: string | null;
  barcode: string | null;
  costPrice: number;
  sellingPrice: number;
  taxRateId: string;
  unitId: string;
  trackInventory: boolean;
}
