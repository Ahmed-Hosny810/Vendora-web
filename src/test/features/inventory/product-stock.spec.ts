import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, describe, expect, it } from 'vitest';
import { AppSession } from '../../../app/core/session';
import { ProductStock } from '../../../app/features/inventory/components/product-stock/product-stock';

const URL = '/api/v1/StockBalances';

const stock = (branchId: string, productVariantId: string | null, extra: object = {}) => ({
  id: `${branchId}-${productVariantId}`,
  branchId,
  productId: 'p-1',
  productVariantId,
  productNameEn: 'Shirt',
  variantName: productVariantId,
  unitSymbol: 'pc',
  isDecimalAllowed: false,
  quantityOnHand: 12,
  quantityReserved: 2,
  lowStockThreshold: 5,
  rowVersion: 'A',
  createdAt: '2026-12-22T10:00:00',
  ...extra,
});

const BRANCHES = [
  { id: 'b-2', nameEn: 'Nasr City', status: 'Active' },
  { id: 'b-1', nameEn: 'Maadi', status: 'Active' },
  { id: 'b-3', nameEn: 'Old shop', status: 'Inactive' },
];

describe('ProductStock', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ProductStock>;
  let el: HTMLElement;
  const branchId = signal<string | null>('b-1');

  async function open(role = 'TenantOwner'): Promise<void> {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', children: [] }]),
        {
          provide: AppSession,
          useValue: { branchId, isManager: () => role === 'TenantOwner', role: () => role },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProductStock);
    fixture.componentRef.setInput('productId', 'p-1');
    el = fixture.nativeElement;
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  async function answer(rows: object[], branches: object[] | null = BRANCHES): Promise<void> {
    const list = http.expectOne((r) => r.url === '/api/v1/Branches');
    if (branches) list.flush({ succeeded: true, data: branches });
    else list.flush(null, { status: 403, statusText: 'Forbidden' });
    const req = http.expectOne((r) => r.url === URL);
    expect(req.request.params.get('parameter.filter.productId')).toBe('p-1');
    expect(req.request.params.has('parameter.filter.branchId')).toBe(false);
    req.flush(paged(rows));
    await settle();
  }

  const paged = (rows: object[]) => ({
    succeeded: true,
    data: rows,
    pageNumber: 1,
    pageSize: 50,
    totalCount: rows.length,
  });
  const rows = () => [...el.querySelectorAll('tbody tr')];
  const cells = (row: number) =>
    [...rows()[row].querySelectorAll('td')].map((td) => td.textContent!.trim());

  // The drawer opens in an overlay, outside the component.
  const drawer = () => document.querySelector<HTMLElement>('app-threshold-drawer');
  const banner = () => drawer()?.querySelector('.vd-banner')?.textContent?.trim();

  async function type(value: string): Promise<void> {
    const field = drawer()!.querySelector<HTMLInputElement>('#th-level')!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  async function save(): Promise<void> {
    drawer()!.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
  }

  async function refuse(message: string): Promise<void> {
    http
      .expectOne(`${URL}/threshold`)
      .flush({ succeeded: false, message }, { status: 409, statusText: 'Conflict' });
    await settle();
  }

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
  });

  it('lists each branch and variant, by name, with what is free to sell', async () => {
    await open();
    await answer([stock('b-2', 'Small'), stock('b-1', 'Small'), stock('b-1', 'Large')]);
    expect(rows().length).toBe(3);
    expect(cells(0).slice(0, 5)).toEqual(['Maadi', 'Large', '12pc', '10', '5']);
    expect(cells(1)[1]).toBe('Small');
    expect(cells(2)[0]).toBe('Nasr City');
  });

  it('opens the history on the row’s branch, not the one in the top bar', async () => {
    await open();
    await answer([stock('b-2', null)]);
    expect(el.querySelectorAll('thead th').length).toBe(6); // no variant column
    const link = rows()[0].querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/inventory/p-1/history');
    link.click();
    expect(branchId()).toBe('b-2');
  });

  it('shows an inactive branch’s stock without actions', async () => {
    await open();
    await answer([stock('b-3', null)]);
    expect(rows()[0].textContent).toContain('productStock.inactive');
    expect(rows()[0].querySelector('.actions')!.children.length).toBe(0);
  });

  it('still shows the stock when the branch names can’t be read', async () => {
    await open();
    await answer([stock('b-1', null)], null);
    expect(cells(0)[0]).toBe('—');
  });

  it('hides the level button from cashiers', async () => {
    await open('Cashier');
    await answer([stock('b-1', null)]);
    expect(rows()[0].querySelector('button')).toBeNull();
  });

  it('links to opening stock when the product was never counted', async () => {
    await open();
    await answer([]);
    expect(el.querySelector('.vd-empty a')!.getAttribute('href')).toBe(
      '/inventory/opening?product=p-1',
    );
  });

  it('saves the level and refreshes the row', async () => {
    await open();
    await answer([stock('b-1', 'Small')]);
    rows()[0].querySelector('button')!.click();
    await settle();

    await type('-1');
    await save();
    await type('2.5');
    await save();
    http.expectNone(`${URL}/threshold`);

    await type('0');
    await save();
    const req = http.expectOne(`${URL}/threshold`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      branchId: 'b-1',
      productId: 'p-1',
      productVariantId: 'Small',
      lowStockThreshold: 0,
      rowVersion: 'A',
    });
    req.flush({ succeeded: true, data: 'x' });
    await settle();
    await answer([stock('b-1', 'Small', { lowStockThreshold: 0 })]);
    expect(cells(0)[4]).toBe('—');
    expect(rows()[0].classList).toContain('is-new');
  });

  for (const message of [
    'This balance has changed. Reload it and try again.',
    'Stock changed while updating the threshold. Reload and retry.',
    'The stock alert changed concurrently. Reload and retry.',
  ]) {
    it(`takes the latest version and keeps the number: "${message}"`, async () => {
      await open();
      await answer([stock('b-1', null)]);
      rows()[0].querySelector('button')!.click();
      await settle();
      await type('8');
      await save();
      await refuse(message);
      http
        .expectOne((r) => r.url === URL)
        .flush(paged([stock('b-1', null, { rowVersion: 'B', quantityOnHand: 11 })]));
      await settle();
      expect(banner()).toContain('errors.changed');
      expect(drawer()!.textContent).toContain('11 pc');

      await save();
      const req = http.expectOne(`${URL}/threshold`);
      expect(req.request.body).toMatchObject({ lowStockThreshold: 8, rowVersion: 'B' });
      req.flush({ succeeded: false, message: 'Boom' }, { status: 500, statusText: 'Error' });
      await settle();
      expect(banner()).toContain('errors.failed');
    });
  }
});
