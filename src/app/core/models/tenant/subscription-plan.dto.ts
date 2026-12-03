// Mirrors Pos.tenant.Application/Features/SubscriptionPlans. Guids and dates are strings.

/** SubscriptionPlanDto. A null limit means unlimited. */
export interface SubscriptionPlanDto {
  id: string;
  nameAr: string;
  nameEn: string;
  code: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  monthlyPrice: number;
  currencyCode: string;
  branchLimit: number | null;
  productLimit: number | null;
  cashierLimit: number | null;
  allowVariants: boolean;
}

/** CreateSubscriptionPlanCommand (platform admins). */
export interface CreateSubscriptionPlanRequest {
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  monthlyPrice: number;
  currencyCode: string;
  branchLimit?: number | null;
  productLimit?: number | null;
  cashierLimit?: number | null;
  allowVariants: boolean;
}

/** UpdateSubscriptionPlanCommand (platform admins). The id also goes in the URL. */
export interface UpdateSubscriptionPlanRequest extends CreateSubscriptionPlanRequest {
  id: string;
  isActive: boolean;
}
