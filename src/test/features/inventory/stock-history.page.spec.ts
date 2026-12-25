import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, describe, expect, it } from 'vitest';
import { AppSession } from '../../../app/core/session';
import { StockHistoryPage } from '../../../app/features/inventory/stock-history/stock-history.page';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';

const stock = (productVariantId: string | null) => ({
  id: 's-' + productVariantId,
  branchId: 'b-1',
  productId: 'p-1',
  productVariantId,
  productNameEn: 'Shirt',
  variantName: productVariantId,
  unitSymbol: 'pc',
  quantityOnHand: 9,
  quantityReserved: 0,
  lowStockThreshold: 0,
  rowVersion: 'A',
  createdAt: '2026-12-22T10:00:00',
});

const move = (id: string, extra: object = {}) => ({
  id,
  movementType: 'Adjustment',
  quantityDelta: -1,
  afterQty: 9,
  referenceId: 'r-' + id,
  reason: 'Damaged',
  note: null,
  createdAt: '2026-12-22T10:00:00',
  ...extra,
});

describe('StockHistoryPage', () => {
  let http: HttpTestingController;
  let session: AppSession;
  let fixture: ComponentFixture<StockHistoryPage>;
  let el: HTMLElement;

  async function open(variant: string | null = 'v-1'): Promise<void> {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        AppShell,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ productId: 'p-1' }),
              queryParamMap: convertToParamMap(variant ? { variant } : {}),
            },
          },
        },
      ],
    });
    session = TestBed.inject(AppSession);
    session.branchId.set('b-1');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(StockHistoryPage);
    el = fixture.nativeElement;
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  async function answerStock(rows: object[]): Promise<void> {
    http
      .expectOne((r) => r.url === '/api/v1/StockBalances')
      .flush({ succeeded: true, data: rows, pageNumber: 1, pageSize: 50, totalCount: rows.length });
    await settle();
  }

  async function answerMoves(rows: object[], totalCount: number): Promise<Record<string, string>> {
    const req = http.expectOne((r) => r.url === '/api/v1/StockMovements');
    const p = req.request.params;
    const asked = Object.fromEntries(p.keys().map((k) => [k.replace('parameter.', ''), p.get(k)!]));
    const pageNumber = Number(asked['pageNumber']);
    req.flush({ succeeded: true, data: rows, pageNumber, pageSize: 50, totalCount });
    await settle();
    return asked;
  }

  const rows = () => el.querySelectorAll('tbody tr');
  const more = () => el.querySelector<HTMLButtonElement>('.more button');

  afterEach(() => http.verify());

  it('asks for this variant, newest first, and shows the reason, the note and a sale link', async () => {
    await open();
    await answerStock([stock('v-1')]);
    const asked = await answerMoves(
      [
        move('1', { movementType: 'Sale', reason: null }),
        move('2', { note: 'fell' }),
        move('3', { reason: 'Monthly count' }),
        move('4', { movementType: 'TransferOut', reason: null }),
      ],
      4,
    );
    expect(asked).toMatchObject({
      orderDescending: 'true',
      'filter.branchId': 'b-1',
      'filter.productId': 'p-1',
      'filter.productVariantId': 'v-1',
    });
    expect(rows()[0].querySelector('a')!.getAttribute('href')).toBe('/sales/r-1/receipt');
    expect(rows()[1].textContent).toContain('reasons.damaged');
    expect(rows()[1].textContent).toContain('fell');
    expect(rows()[3].querySelector('a')!.getAttribute('href')).toBe('/transfers/r-4');
    // A draft adjustment's own words.
    expect(rows()[2].textContent).toContain('Monthly count');
    expect(more()).toBeNull();
  });

  it('adds older pages without repeating a row, and starts over when filtered', async () => {
    await open();
    await answerStock([stock('v-1')]);
    await answerMoves([move('1'), move('2')], 70);

    more()!.click();
    await settle();
    expect((await answerMoves([move('2'), move('3')], 70))['pageNumber']).toBe('2');
    expect(rows().length).toBe(3);
    expect(more()).toBeNull();

    el.querySelectorAll<HTMLButtonElement>('.vd-chip')[1].click();
    await settle();
    await answerStock([stock('v-1')]);
    const asked = await answerMoves([], 0);
    expect(asked).toMatchObject({ pageNumber: '1', 'filter.movementType': 'Sale' });
    expect(el.querySelector('.no-match')).not.toBeNull();
  });

  it('says so when the item was never counted at this branch', async () => {
    await open();
    await answerStock([]);
    await answerMoves([], 0);
    expect(el.querySelector('.vd-empty__title')!.textContent).toContain('notCountedTitle');
    expect(el.querySelector('.vd-empty a')!.getAttribute('href')).toBe('/inventory/opening?product=p-1');
  });
});
