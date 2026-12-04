import { Plan } from '../../core/models';
import { SubscriptionPlanDto } from '../../core/models/tenant/subscription-plan.dto';

/**
 * Turns the backend plan into the shape the plan cards show.
 * Name and description come in the active language, falling back to the other one
 * when the chosen language is empty. A null limit stays null (unlimited).
 */
export function toPlan(dto: SubscriptionPlanDto, lang: 'en' | 'ar'): Plan {
  const ar = lang === 'ar';
  return {
    id: dto.id,
    code: dto.code,
    name: (ar ? dto.nameAr || dto.nameEn : dto.nameEn || dto.nameAr) ?? '',
    description: (ar ? dto.descriptionAr ?? dto.descriptionEn : dto.descriptionEn ?? dto.descriptionAr) ?? '',
    price: dto.monthlyPrice,
    limits: {
      branches: dto.branchLimit,
      products: dto.productLimit,
      cashiers: dto.cashierLimit,
      variants: dto.allowVariants,
    },
  };
}
