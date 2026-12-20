import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BranchesService } from '../../../../app/core/services/branch/branches/branches.service';
import { PosTerminalsService } from '../../../../app/core/services/branch/pos-terminals/pos-terminals.service';

const ok = <T>(data: T) => ({ succeeded: true, message: null, errors: null, data });

describe('branch services', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('BranchesService.update puts the body on the branch address', () => {
    let id: string | undefined;
    TestBed.inject(BranchesService)
      .update('b-1', { code: 'A', nameEn: 'A', nameAr: null, address: null, city: null, phone: null, receiptHeader: null, allowNegativeStock: false })
      .subscribe((v) => (id = v));
    const req = http.expectOne('/api/v1/Branches/b-1');
    expect(req.request.method).toBe('PUT');
    req.flush(ok('b-1'));
    expect(id).toBe('b-1');
  });

  it('BranchesService.setMain sends the branch id in the query string', () => {
    TestBed.inject(BranchesService).setMain('b-1').subscribe();
    const req = http.expectOne((r) => r.url === '/api/v1/Branches/set-main');
    expect(req.request.method).toBe('POST');
    expect(req.request.params.get('branchId')).toBe('b-1');
    req.flush(ok('done'));
  });

  it('BranchesService.deactivate posts to the branch action', () => {
    TestBed.inject(BranchesService).deactivate('b-1').subscribe();
    const req = http.expectOne('/api/v1/Branches/b-1/deactivate');
    expect(req.request.method).toBe('POST');
    req.flush(ok('done'));
  });

  it('PosTerminalsService sends branchId and terminalId as query parameters', () => {
    const service = TestBed.inject(PosTerminalsService);

    service.create('b-1', { name: 'N', deviceCode: 'D' }).subscribe();
    const create = http.expectOne((r) => r.url === '/api/v1/PosTerminals' && r.method === 'POST');
    expect(create.request.params.get('branchId')).toBe('b-1');
    create.flush(ok('x-1'));

    service.update('b-1', 'x-1', { name: 'N', deviceCode: 'D' }).subscribe();
    const update = http.expectOne((r) => r.url === '/api/v1/PosTerminals' && r.method === 'PUT');
    expect(update.request.params.get('terminalId')).toBe('x-1');
    update.flush(ok('x-1'));

    service.deactivate('b-1', 'x-1').subscribe();
    const off = http.expectOne((r) => r.url === '/api/v1/PosTerminals/deactivate');
    expect(off.request.params.get('branchId')).toBe('b-1');
    off.flush(ok('done'));
  });
});
