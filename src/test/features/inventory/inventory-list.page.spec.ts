import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppSession } from '../../../app/core/session';
import { InventoryListPage } from '../../../app/features/inventory/inventory-list/inventory-list.page';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';

const row = (id: string) => ({
  id,
  productId: 'p-' + id,
  productVariantId: null,
  productNameEn: `Item ${id}`,
  variantName: null,
  sku: null,
  unitSymbol: 'pc',
  isDecimalAllowed: false,
  quantityOnHand: 3,
  lowStockThreshold: 5,
  createdAt: '2026-12-22T10:00:00',
  updatedAt: null,
});

describe('InventoryListPage', () => {
  let http: HttpTestingController;
  let session: AppSession;
  let fixture: ComponentFixture<InventoryListPage>;
  let el: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), AppShell],
    });
    http = TestBed.inject(HttpTestingController);
    session = TestBed.inject(AppSession);
    fixture = TestBed.createComponent(InventoryListPage);
    el = fixture.nativeElement;
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  async function settle(ms = 0): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }

  async function answerList(ids: string[], totalCount: number): Promise<Record<string, string>> {
    const req = http.expectOne((r) => r.url === '/api/v1/StockBalances');
    const params = req.request.params;
    const asked = Object.fromEntries(params.keys().map((k) => [k.replace('parameter.', ''), params.get(k)!]));
    const pageNumber = Number(asked['pageNumber']);
    req.flush({ succeeded: true, data: ids.map(row), pageNumber, pageSize: 20, totalCount });
    await settle();
    return asked;
  }

  async function answerSummary(totalCount: number, lowCount = 0, outCount = 0): Promise<string> {
    const req = http.expectOne((r) => r.url.endsWith('/summary'));
    req.flush({ succeeded: true, data: { totalCount, lowCount, outCount } });
    await settle();
    return req.request.params.get('branchId')!;
  }

  const names = () => [...el.querySelectorAll('tbody b')].map((b) => b.textContent).filter((t) => t?.startsWith('Item'));

  it('waits for the branch, then loads its items and counts', async () => {
    await settle();
    http.expectNone(() => true);

    session.branchId.set('b-1');
    await settle();
    expect(await answerList(['1'], 1)).toEqual({
      pageNumber: '1',
      pageSize: '20',
      orderKey: 'ProductName',
      'filter.branchId': 'b-1',
    });
    expect(await answerSummary(1, 1)).toBe('b-1');
    expect(names()).toEqual(['Item 1']);
    expect([...el.querySelectorAll('.vd-chip .n')].map((n) => n.textContent)).toEqual(['1', '1', '0']);
  });

  it('never shows one branch’s stock under another branch', async () => {
    session.branchId.set('b-1');
    await settle();
    await answerList(['1'], 1);
    await answerSummary(1);

    session.branchId.set('b-2');
    await settle();
    expect(names()).toEqual([]);
    expect((await answerList(['2'], 1))['filter.branchId']).toBe('b-2');
    await answerSummary(1);
    expect(names()).toEqual(['Item 2']);
  });

  it('filters by level on the server, and tells "no match" from "nothing counted"', async () => {
    session.branchId.set('b-1');
    await settle();
    await answerList(['1'], 1);
    await answerSummary(1);

    el.querySelectorAll<HTMLButtonElement>('.vd-chip')[2].click();
    await settle();
    expect((await answerList([], 0))['filter.level']).toBe('Out');
    expect(el.querySelector('.no-match')).not.toBeNull();
    expect(el.querySelector('.vd-empty')).toBeNull();
  });

  it('says so when the business has no active branch', async () => {
    session.branchesLoaded.set(true);
    await settle();
    expect(el.querySelector('.vd-empty__title')!.textContent).toContain('noBranchTitle');
  });
});
