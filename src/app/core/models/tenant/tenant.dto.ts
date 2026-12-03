// Mirrors Pos.tenant.Application/Features/Tenants.
import { PagedRequest } from '../../../shared/models/PagedRequest';
import {
  TenantInventoryMode,
  TenantStatus,
  TenantSubscriptionStatus,
} from './tenant-statuses';

/** TenantSettingsDto. */
export interface TenantSettingsDto {
  defaultVatRate: number;
  pricesIncludeTax: boolean;
  receiptFooterAr: string | null;
  receiptFooterEn: string | null;
  allowReturns: boolean;
  discountLimitPercent: number;
  defaultLanguage: string;
}

/**
 * TenantSubscriptionDto. The plan fields are null when the plan wasn't loaded.
 * Dates are null until the first payment activates the subscription.
 */
export interface TenantSubscriptionDto {
  id: string;
  tenantId: string;
  planId: string;
  planCode: string | null;
  planNameAr: string | null;
  planNameEn: string | null;
  monthlyPrice: number | null;
  currencyCode: string | null;
  branchLimit: number | null;
  productLimit: number | null;
  cashierLimit: number | null;
  allowVariants: boolean;
  status: TenantSubscriptionStatus;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  gracePeriodEndsAt: string | null;
}

/** TenantUsageCountersDto: what the business uses against its plan limits. */
export interface TenantUsageCountersDto {
  branchCount: number;
  productCount: number;
  cashierCount: number;
  updatedAt: string;
}

/**
 * TenantDto. The three nested parts are only filled when asked for through the includes.
 * The backend upper-cases `businessTypeCode` when it saves it, so it comes back as "CAFE".
 */
export interface TenantDto {
  id: string;
  nameAr: string | null;
  nameEn: string;
  businessTypeCode: string;
  status: TenantStatus;
  currencyCode: string;
  inventoryMode: TenantInventoryMode;
  createdAt: string;
  updatedAt: string | null;
  tenantSettings: TenantSettingsDto | null;
  tenantSubscriptions: (TenantSubscriptionDto | null)[];
  tenantUsageCounters: TenantUsageCountersDto | null;
}

/** TenantStatusHistoryDto: one change of the business's status. */
export interface TenantStatusHistoryDto {
  id: string;
  tenantId: string;
  oldStatus: TenantStatus;
  newStatus: TenantStatus;
  reason: string | null;
  changedAt: string;
}

/**
 * TenantUsageUpdateResult. The backend sends `counterType` as a number
 * (its enum has no string converter): 0 = Branch, 1 = Product, 2 = Cashier.
 */
export interface TenantUsageUpdateResult {
  tenantId: string;
  counterType: 0 | 1 | 2;
  usedCount: number;
  maxAllowed: number | null;
}

/** CreateTenantCommand (the pending owner, during onboarding). Returns the new tenant id. */
export interface CreateTenantRequest {
  nameAr?: string | null;
  nameEn: string;
  businessTypeCode: string;
  currencyCode: string;
  inventoryMode: TenantInventoryMode;
  planCode: string;
}

/** UpdateTenantSettingsCommand. */
export type UpdateTenantSettingsRequest = TenantSettingsDto;

/** Body of activate / suspend / cancel (platform admins). The tenant id goes in the URL. */
export interface TenantStatusChangeRequest {
  reason?: string | null;
}

/** TenantIncludes (query string of /tenants/me and /tenants/{id}): which nested parts to load. */
export interface TenantIncludes {
  tenantSettings?: boolean;
  tenantSubscription?: boolean;
  tenantUsageCounters?: boolean;
}

export type TenantOrderKey =
  | 'NameAr'
  | 'NameEn'
  | 'Status'
  | 'CurrencyCode'
  | 'InventoryMode'
  | 'CreatedAt'
  | 'UpdatedAt';

/** GetAllTenantsQueryParameter: the BODY of POST /tenants/GetAll (platform admins). */
export interface TenantListQuery extends PagedRequest<TenantOrderKey> {
  filter?: {
    id?: string;
    nameAr?: string;
    nameEn?: string;
    businessTypeCode?: string;
    status?: TenantStatus;
    currencyCode?: string;
    inventoryMode?: TenantInventoryMode;
    createdAt?: string;
    updatedAt?: string;
  };
  includes?: TenantIncludes;
}
