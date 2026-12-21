import { describe, expect, it } from 'vitest';
import { CategoryDto, TaxRateDto, UnitDto } from '../../../app/core/models/catalog/catalog.dto';
import {
  toCategory,
  toCategoryRequest,
  toTaxRate,
  toTaxRateRequest,
  toUnit,
  toUnitRequest,
} from '../../../app/shared/mappers/catalog';

const category: CategoryDto = {
  id: 'c-1',
  tenantId: 't-1',
  parentCategoryId: null,
  nameAr: null,
  nameEn: 'Drinks',
  sortOrder: 2,
  isVisible: true,
  status: 'Inactive',
  createdAt: '',
  updatedAt: null,
};

describe('categories', () => {
  it('maps a category: empty Arabic name, active flag from status', () => {
    expect(toCategory(category)).toEqual({
      id: 'c-1',
      nameEn: 'Drinks',
      nameAr: '',
      parentId: null,
      sortOrder: 2,
      visible: true,
      active: false,
    });
  });

  it('sends top level and a blank Arabic name as null', () => {
    const request = toCategoryRequest({
      nameEn: ' Drinks ',
      nameAr: ' ',
      parentId: '',
      sortOrder: 1,
      visible: false,
    });
    expect(request).toEqual({
      parentCategoryId: null,
      nameAr: null,
      nameEn: 'Drinks',
      sortOrder: 1,
      isVisible: false,
    });
  });

  it('keeps a chosen parent', () => {
    expect(
      toCategoryRequest({ nameEn: 'Tea', nameAr: '', parentId: 'c-1', sortOrder: 0, visible: true })
        .parentCategoryId,
    ).toBe('c-1');
  });
});

describe('units', () => {
  const unit: UnitDto = {
    id: 'u-1',
    tenantId: null,
    name: 'Kilogram',
    symbol: 'kg',
    isDecimalAllowed: true,
    isGlobal: true,
    createdAt: '',
    updatedAt: null,
  };

  it('maps a built-in unit', () => {
    expect(toUnit(unit)).toEqual({
      id: 'u-1',
      name: 'Kilogram',
      symbol: 'kg',
      allowFractions: true,
      isGlobal: true,
    });
  });

  it('builds the request from the form', () => {
    expect(toUnitRequest({ name: ' Box ', symbol: ' bx ', allowFractions: false })).toEqual({
      name: 'Box',
      symbol: 'bx',
      isDecimalAllowed: false,
    });
  });
});

describe('tax rates', () => {
  const rate: TaxRateDto = {
    id: 'r-1',
    tenantId: 't-1',
    name: 'VAT',
    rate: 14,
    isDefault: true,
    isActive: false,
    createdAt: '',
    updatedAt: null,
  };

  it('maps isActive to active', () => {
    expect(toTaxRate(rate)).toEqual({ id: 'r-1', name: 'VAT', rate: 14, isDefault: true, active: false });
  });

  it('builds the request without the active flag', () => {
    expect(toTaxRateRequest({ name: ' VAT ', rate: 14, isDefault: true })).toEqual({
      name: 'VAT',
      rate: 14,
      isDefault: true,
    });
  });
});
