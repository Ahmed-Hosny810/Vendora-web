import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TokenStoreService } from '../../../app/core/services/identity/token-store/token-store.service';
import { AppSession } from '../../../app/core/session';
import { readSavedSetup, saveSetup } from '../../../app/core/session/setup-storage';

const branch = { id: 'b-1', nameEn: 'Main', status: 'Active', isMain: true };
const page = (data: object[]) => ({
  succeeded: true,
  data,
  pageNumber: 1,
  pageSize: 1,
  totalCount: data.length,
});

describe('AppSession.reloadWorkspace', () => {
  let http: HttpTestingController;
  let session: AppSession;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: TokenStoreService,
          useValue: { claims: () => ({ name: 'A', role: 'TenantOwner' }), tenantId: () => 't-1' },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(AppSession);
  });

  afterEach(() => http.verify());

  const answer = (part: string, body: object) =>
    http.expectOne((r) => r.url.includes(part)).flush(body);

  function answerOthers(): void {
    answer('Categories/search', page([{ id: 'c' }]));
    answer('TaxRates', page([{ id: 'r' }]));
    answer('StockBalances', page([]));
    answer('PaymentMethods', page([{ id: 'm' }]));
    answer('CashierShifts', page([]));
    answer('Tenants/me', {
      succeeded: true,
      data: { tenantUsageCounters: { productCount: 2, cashierCount: 0 } },
    });
  }

  it('checks everything together, and knows nothing until the answers are in', () => {
    session.reloadWorkspace();
    // Sent without waiting for the branches.
    answerOthers();
    expect(session.setupChecked()).toBe(false);
    expect(session.setupDone().size).toBe(0);

    answer('/Branches', page([branch]));
    expect(session.branchId()).toBe('b-1'); // the switcher doesn't wait for the terminals
    answer('PosTerminals', page([{ id: 'x' }]));

    expect(session.setupChecked()).toBe(true);
    const expected = new Set(['branch', 'terminal', 'catalog', 'products', 'payments']);
    expect(session.setupDone()).toEqual(expected);
    expect(readSavedSetup('t-1')).toEqual(expected);
  });

  it('shows saved tasks at once and asks only about the open ones', () => {
    saveSetup('t-1', new Set(['branch', 'terminal', 'catalog', 'products', 'payments', 'employees'] as const));
    session.reloadWorkspace();
    expect(session.setupDone().size).toBe(6);
    answer('/Branches', page([branch]));
    answer('StockBalances', page([{ id: 's' }]));
    answer('CashierShifts', page([{ id: 'x' }]));
    expect(session.setupDone().has('stock')).toBe(true);
    expect(session.setupDone().size).toBe(session.setupTotal);
  });

  it('still finishes when the branches can’t be read', () => {
    session.reloadWorkspace();
    http
      .expectOne((r) => r.url.includes('/Branches'))
      .flush(null, { status: 500, statusText: 'Error' });
    answerOthers();
    expect(session.branchesLoaded()).toBe(true);
    expect(session.setupChecked()).toBe(true);
    expect(session.setupDone()).toEqual(new Set(['catalog', 'products', 'payments']));
  });
});
