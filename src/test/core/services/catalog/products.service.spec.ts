import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SaveProductRequest } from '../../../../app/core/models/catalog/product.dto';
import { ProductsService } from '../../../../app/core/services/catalog/products/products.service';

const ok = <T>(data: T) => ({ succeeded: true, message: null, errors: null, data });

describe('ProductsService', () => {
  let http: HttpTestingController;
  let service: ProductsService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(ProductsService);
  });

  afterEach(() => http.verify());

  it('search wraps the paging and filter in "parameter"', () => {
    let total = 0;
    service.search(2, 20, { search: 'cof', status: 'Inactive' }).subscribe((p) => (total = p.totalCount));
    const req = http.expectOne('/api/v1/Products/search');
    expect(req.request.body).toEqual({
      parameter: { pageNumber: 2, pageSize: 20, filter: { search: 'cof', status: 'Inactive' } },
    });
    req.flush({ ...ok([]), pageNumber: 2, pageSize: 20, totalCount: 31 });
    expect(total).toBe(31);
  });

  it('update, activate and deactivate send the id in the body', () => {
    const request = { nameEn: 'Coffee' } as SaveProductRequest;
    service.update('p-1', request).subscribe();
    const update = http.expectOne('/api/v1/Products');
    expect(update.request.method).toBe('PUT');
    expect(update.request.body).toEqual({ productId: 'p-1', nameEn: 'Coffee' });
    update.flush(ok('p-1'));

    service.activate('p-1').subscribe();
    service.deactivate('p-1').subscribe();
    for (const action of ['activate', 'deactivate']) {
      const req = http.expectOne(`/api/v1/Products/${action}`);
      expect(req.request.body).toEqual({ productId: 'p-1' });
      req.flush(ok(true));
    }
  });
});
