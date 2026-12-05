import { SubscriptionPlanDto } from '../../../app/core/models/tenant/subscription-plan.dto';
import { toPlan } from '../../../app/shared/mappers/plan';

const dto: SubscriptionPlanDto = {
  id: 'p1',
  code: 'STARTER',
  nameEn: 'Starter',
  nameAr: 'المبتدئ',
  descriptionEn: 'For one shop',
  descriptionAr: 'لمتجر واحد',
  monthlyPrice: 199,
  currencyCode: 'EGP',
  branchLimit: 1,
  productLimit: null,
  cashierLimit: 2,
  allowVariants: false,
};

describe('toPlan', () => {
  it('maps the fields and keeps null limits as unlimited', () => {
    expect(toPlan(dto, 'en')).toEqual({
      id: 'p1',
      code: 'STARTER',
      name: 'Starter',
      description: 'For one shop',
      price: 199,
      limits: { branches: 1, products: null, cashiers: 2, variants: false },
    });
  });

  it('uses the Arabic name and description for ar', () => {
    const plan = toPlan(dto, 'ar');
    expect(plan.name).toBe('المبتدئ');
    expect(plan.description).toBe('لمتجر واحد');
  });

  it('falls back to the other language when a description is missing', () => {
    expect(toPlan({ ...dto, descriptionAr: null }, 'ar').description).toBe('For one shop');
  });

  it('returns an empty description when neither language has one', () => {
    expect(toPlan({ ...dto, descriptionAr: null, descriptionEn: null }, 'en').description).toBe('');
  });
});
