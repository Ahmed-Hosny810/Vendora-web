import {
  ProductDto,
  ProductImageDto,
  ProductListItemDto,
  ProductVariantDto,
  SaveProductRequest,
  SaveVariantRequest,
} from '../../core/models/catalog/product.dto';
import {
  Product,
  ProductForm,
  ProductListItem,
  Variant,
  VariantForm,
} from '../../features/products/products.models';

export function toProductListItem(dto: ProductListItemDto): ProductListItem {
  return {
    id: dto.id,
    nameEn: dto.nameEn,
    nameAr: dto.nameAr ?? '',
    sku: dto.sku ?? '',
    barcode: dto.barcode ?? '',
    categoryName: dto.categoryNameEn,
    price: dto.sellingPrice,
    cost: dto.costPrice,
    trackInventory: dto.trackInventory,
    active: dto.status === 'Active',
    variantCount: dto.variantCount,
    imageUrl: dto.mainImageUrl,
  };
}

export function toProduct(dto: ProductDto): Product {
  const image = mainImage(dto);
  return {
    id: dto.id,
    nameEn: dto.nameEn,
    nameAr: dto.nameAr ?? '',
    categoryId: dto.categoryId,
    categoryName: dto.categoryNameEn ?? '',
    unitId: dto.unitId,
    unitName: dto.unitName ?? '',
    taxRateId: dto.taxRateId,
    taxRateName: taxRateLabel(dto.taxRateName ?? '', dto.taxRateValue ?? 0),
    sku: dto.sku ?? '',
    barcode: dto.barcode ?? '',
    costPrice: dto.costPrice,
    sellingPrice: dto.sellingPrice,
    trackInventory: dto.trackInventory,
    active: dto.status === 'Active',
    imageId: image?.id ?? null,
    imageUrl: image?.imageUrl ?? null,
  };
}

/** The same rule as the list: the main image, else the first one. */
function mainImage(dto: ProductDto): ProductImageDto | undefined {
  const images = [...dto.images].sort((a, b) => a.sortOrder - b.sortOrder);
  return images.find((image) => image.isMain) ?? images[0];
}

export function toProductForm(product: Product): ProductForm {
  return {
    nameEn: product.nameEn,
    nameAr: product.nameAr,
    categoryId: product.categoryId,
    unitId: product.unitId,
    sku: product.sku,
    barcode: product.barcode,
    costPrice: product.costPrice ?? 0,
    sellingPrice: product.sellingPrice,
    taxRateId: product.taxRateId,
    trackInventory: product.trackInventory,
  };
}

/** Blank optional fields are sent as null. */
export function toProductRequest(form: ProductForm): SaveProductRequest {
  return {
    categoryId: form.categoryId,
    nameAr: form.nameAr.trim() || null,
    nameEn: form.nameEn.trim(),
    sku: form.sku.trim() || null,
    barcode: form.barcode.trim() || null,
    costPrice: form.costPrice,
    sellingPrice: form.sellingPrice,
    taxRateId: form.taxRateId,
    unitId: form.unitId,
    trackInventory: form.trackInventory,
  };
}

export function toVariant(dto: ProductVariantDto): Variant {
  return {
    id: dto.id,
    name: dto.name,
    option1Name: dto.optionKey1 ?? '',
    option1Value: dto.optionValue1 ?? '',
    option2Name: dto.optionKey2 ?? '',
    option2Value: dto.optionValue2 ?? '',
    price: dto.sellingPrice,
    cost: dto.costPrice,
    sku: dto.sku ?? '',
    barcode: dto.barcode ?? '',
    active: dto.status === 'Active',
  };
}

/** Blank optional fields are sent as null. */
export function toVariantRequest(form: VariantForm): SaveVariantRequest {
  return {
    name: form.name.trim(),
    sku: form.sku.trim() || null,
    barcode: form.barcode.trim() || null,
    sellingPrice: form.price,
    costPrice: form.cost,
    optionKey1: form.option1Name.trim() || null,
    optionValue1: form.option1Value.trim() || null,
    optionKey2: form.option2Name.trim() || null,
    optionValue2: form.option2Value.trim() || null,
  };
}

/** "Standard (14%)" */
export function taxRateLabel(name: string, rate: number): string {
  return `${name} (${rate}%)`;
}
