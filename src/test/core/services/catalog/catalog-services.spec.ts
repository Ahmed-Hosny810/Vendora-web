import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CategoriesService } from '../../../../app/core/services/catalog/categories/categories.service';
import { TaxRatesService } from '../../../../app/core/services/catalog/tax-rates/tax-rates.service';
import { UnitsService } from '../../../../app/core/services/catalog/units/units.service';

const ok = <T>(data: T) => ({ succeeded: true, message: null, errors: null, data });

describe('catalog services', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('CategoriesService.search wraps the paging in "parameter" and sends no orderKey', () => {
    TestBed.inject(CategoriesService).search(2, 50).subscribe();
    const req = http.expectOne('/api/v1/Categories/search');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ parameter: { pageNumber: 2, pageSize: 50 } });
    req.flush({ ...ok([]), pageNumber: 2, pageSize: 50, totalCount: 0 });
  });

  it('CategoriesService.deactivate sends the id in the body', () => {
    TestBed.inject(CategoriesService).deactivate('c-1').subscribe();
    const req = http.expectOne('/api/v1/Categories/deactivate');
    expect(req.request.body).toEqual({ categoryId: 'c-1' });
    req.flush(ok(true));
  });

  it('CategoriesService.update puts the id in the URL', () => {
    TestBed.inject(CategoriesService)
      .update('c-1', { parentCategoryId: null, nameAr: null, nameEn: 'A', sortOrder: 0, isVisible: true })
      .subscribe();
    const req = http.expectOne('/api/v1/Categories/c-1');
    expect(req.request.method).toBe('PUT');
    req.flush(ok('c-1'));
  });

  it('UnitsService.update puts the id in the body', () => {
    TestBed.inject(UnitsService)
      .update('u-1', { name: 'Box', symbol: 'bx', isDecimalAllowed: false })
      .subscribe();
    const req = http.expectOne('/api/v1/Units');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ unitId: 'u-1', name: 'Box', symbol: 'bx', isDecimalAllowed: false });
    req.flush(ok('u-1'));
  });

  it('TaxRatesService lists with GET and updates with the id in the body', () => {
    const service = TestBed.inject(TaxRatesService);

    service.list().subscribe();
    const list = http.expectOne((r) => r.method === 'GET' && r.url === '/api/v1/TaxRates');
    list.flush(ok([]));

    service.update('r-1', { name: 'VAT', rate: 14, isDefault: true }).subscribe();
    const update = http.expectOne((r) => r.method === 'PUT');
    expect(update.request.body).toEqual({ taxRateId: 'r-1', name: 'VAT', rate: 14, isDefault: true });
    update.flush(ok('r-1'));

    service.activate('r-1').subscribe();
    const activate = http.expectOne('/api/v1/TaxRates/activate');
    expect(activate.request.body).toEqual({ taxRateId: 'r-1' });
    activate.flush(ok(true));
  });
});
