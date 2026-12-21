import {
  CategoryDto,
  SaveCategoryRequest,
  SaveTaxRateRequest,
  SaveUnitRequest,
  TaxRateDto,
  UnitDto,
} from '../../core/models/catalog/catalog.dto';
import {
  Category,
  CategoryForm,
  TaxRate,
  TaxRateForm,
  Unit,
  UnitForm,
} from '../../features/catalog/catalog.models';

export function toCategory(dto: CategoryDto): Category {
  return {
    id: dto.id,
    nameEn: dto.nameEn,
    nameAr: dto.nameAr ?? '',
    parentId: dto.parentCategoryId,
    sortOrder: dto.sortOrder,
    visible: dto.isVisible,
    active: dto.status === 'Active',
  };
}

/** The form's parentId '' (top level) is sent as null; blank Arabic name as null. */
export function toCategoryRequest(form: CategoryForm): SaveCategoryRequest {
  return {
    parentCategoryId: form.parentId || null,
    nameAr: form.nameAr.trim() || null,
    nameEn: form.nameEn.trim(),
    sortOrder: form.sortOrder,
    isVisible: form.visible,
  };
}

export function toUnit(dto: UnitDto): Unit {
  return {
    id: dto.id,
    name: dto.name,
    symbol: dto.symbol,
    allowFractions: dto.isDecimalAllowed,
    isGlobal: dto.isGlobal,
  };
}

export function toUnitRequest(form: UnitForm): SaveUnitRequest {
  return {
    name: form.name.trim(),
    symbol: form.symbol.trim(),
    isDecimalAllowed: form.allowFractions,
  };
}

export function toTaxRate(dto: TaxRateDto): TaxRate {
  return {
    id: dto.id,
    name: dto.name,
    rate: dto.rate,
    isDefault: dto.isDefault,
    active: dto.isActive,
  };
}

export function toTaxRateRequest(form: TaxRateForm): SaveTaxRateRequest {
  return { name: form.name.trim(), rate: form.rate, isDefault: form.isDefault };
}
