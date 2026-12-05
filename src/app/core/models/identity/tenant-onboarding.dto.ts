// Mirrors Pos.Auth.WebApi/Controllers/V1/TenantOnboardingController (PendingTenant users only).

/**
 * POST /api/v1/tenant-onboarding: creates the user's business.
 * Same fields the Tenant service takes, but here the Arabic name is required.
 */
export interface CreateTenantOnboardingRequest {
  nameAr: string;
  nameEn: string;
  businessTypeCode: string;
  currencyCode: string;
  inventoryMode: 'TrackStock' | 'NoStockTracking';
  planCode: string;
}

/** CreateTenantResult. */
export interface CreateTenantResult {
  tenantId: string;
}
