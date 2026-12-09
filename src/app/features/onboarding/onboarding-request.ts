import { Plan } from '../../core/models';
import { CreateTenantOnboardingRequest } from '../../core/models/identity/tenant-onboarding.dto';
import { BusinessDetails } from './onboarding.models';

/** The Tenant service's business type codes where they are not just the uppercase form. */
const BUSINESS_TYPE_CODES: Record<string, string> = {
  minimarket: 'MINI_MARKET',
  retail: 'GENERAL_RETAIL',
};

/** What the owner entered, in the shape POST /tenant-onboarding takes. */
export function toCreateTenantRequest(
  details: BusinessDetails,
  plan: Plan,
): CreateTenantOnboardingRequest {
  return {
    nameEn: details.nameEn.trim(),
    nameAr: details.nameAr.trim(),
    businessTypeCode: BUSINESS_TYPE_CODES[details.type] ?? details.type.toUpperCase(),
    currencyCode: 'EGP',
    inventoryMode: details.inventory === 'track' ? 'TrackStock' : 'NoStockTracking',
    planCode: plan.code,
  };
}
