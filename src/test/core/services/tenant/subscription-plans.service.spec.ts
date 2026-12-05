import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '../../../../app/shared/models/ApiError';
import { ApiResponse } from '../../../../app/shared/models/ApiResponse';
import { SubscriptionPlanDto } from '../../../../app/core/models/tenant/subscription-plan.dto';
import { SubscriptionPlansService } from '../../../../app/core/services/tenant/SubscriptionPlans/subscription-plans.service';

const BASE = '/api/v1/SubscriptionPlans';

const plan: SubscriptionPlanDto = {
  id: '11111111-1111-1111-1111-111111111111',
  code: 'STARTER',
  nameEn: 'Starter',
  nameAr: 'المبتدئ',
  descriptionEn: null,
  descriptionAr: null,
  monthlyPrice: 199,
  currencyCode: 'EGP',
  branchLimit: 1,
  productLimit: null,
  cashierLimit: 2,
  allowVariants: false,
};

function ok<T>(data: T): ApiResponse<T> {
  return { succeeded: true, message: null, errors: null, data };
}

describe('SubscriptionPlansService', () => {
  let service: SubscriptionPlansService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SubscriptionPlansService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('getActivePlans GETs /active and returns the plans', () => {
    let result: SubscriptionPlanDto[] | undefined;
    service.getActivePlans().subscribe((r) => (result = r));

    const req = http.expectOne(`${BASE}/active`);
    expect(req.request.method).toBe('GET');
    req.flush(ok([plan]));

    expect(result).toEqual([plan]);
  });

  it('getPlanById GETs /{id}', () => {
    let result: SubscriptionPlanDto | undefined;
    service.getPlanById(plan.id).subscribe((r) => (result = r));

    const req = http.expectOne(`${BASE}/${plan.id}`);
    expect(req.request.method).toBe('GET');
    req.flush(ok(plan));

    expect(result).toEqual(plan);
  });

  it('getPlanByCode GETs /by-code/{code}', () => {
    let result: SubscriptionPlanDto | undefined;
    service.getPlanByCode('STARTER').subscribe((r) => (result = r));

    const req = http.expectOne(`${BASE}/by-code/STARTER`);
    expect(req.request.method).toBe('GET');
    req.flush(ok(plan));

    expect(result).toEqual(plan);
  });

  it('add POSTs the body and returns the new id', () => {
    const body = {
      code: 'PRO',
      nameAr: 'محترف',
      nameEn: 'Pro',
      monthlyPrice: 499,
      currencyCode: 'EGP',
      allowVariants: true,
    };
    let id: string | undefined;
    service.add(body).subscribe((r) => (id = r));

    const req = http.expectOne(BASE);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush(ok('22222222-2222-2222-2222-222222222222'));

    expect(id).toBe('22222222-2222-2222-2222-222222222222');
  });

  it('update PUTs to /{id} with the body', () => {
    const body = { ...plan, isActive: true };
    service.update(body).subscribe();

    const req = http.expectOne(`${BASE}/${plan.id}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(body);
    req.flush(ok(plan.id));
  });

  it('delete DELETEs /{id}', () => {
    service.delete(plan.id).subscribe();

    const req = http.expectOne(`${BASE}/${plan.id}`);
    expect(req.request.method).toBe('DELETE');
    req.flush(ok(plan.id));
  });

  it('errors with ApiError when the backend answers succeeded: false', () => {
    let error: unknown;
    service.getActivePlans().subscribe({ error: (e) => (error = e) });

    http.expectOne(`${BASE}/active`).flush({
      succeeded: false,
      message: 'Failed',
      errors: ['Plans unavailable'],
      data: null,
    } satisfies ApiResponse<null>);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).errors).toEqual(['Plans unavailable']);
  });
});
