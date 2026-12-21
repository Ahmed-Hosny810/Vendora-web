export type CatalogStatus = 'Active' | 'Inactive';

/** CategoryDto. */
export interface CategoryDto {
  id: string;
  tenantId: string;
  parentCategoryId: string | null;
  nameAr: string | null;
  nameEn: string;
  sortOrder: number;
  isVisible: boolean;
  status: CatalogStatus;
  createdAt: string;
  updatedAt: string | null;
}

/** Body of create and update category (UpdateCategoryCommand: the id goes in the URL). */
export interface SaveCategoryRequest {
  parentCategoryId: string | null;
  nameAr: string | null;
  nameEn: string;
  sortOrder: number;
  isVisible: boolean;
}

/** UnitDto. `tenantId` is null for the built-in units shared by every business. */
export interface UnitDto {
  id: string;
  tenantId: string | null;
  name: string;
  symbol: string;
  isDecimalAllowed: boolean;
  isGlobal: boolean;
  createdAt: string;
  updatedAt: string | null;
}

/** CreateUnitCommand. Update adds `unitId` (it is in the body, not the URL). */
export interface SaveUnitRequest {
  name: string;
  symbol: string;
  isDecimalAllowed: boolean;
}

/** TaxRateDto. `rate` is a percent, 0 to 100. */
export interface TaxRateDto {
  id: string;
  tenantId: string;
  name: string;
  rate: number;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

/** CreateTaxRateCommand. Update adds `taxRateId` (in the body). */
export interface SaveTaxRateRequest {
  name: string;
  rate: number;
  isDefault: boolean;
}
