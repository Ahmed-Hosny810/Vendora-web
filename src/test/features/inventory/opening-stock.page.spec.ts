import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, describe, expect, it } from 'vitest';
import { AppSession } from '../../../app/core/session';
import { OpeningStockPage } from '../../../app/features/inventory/opening-stock/opening-stock.page';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';

const URL = '/api/v1/StockBalances/opening-stock';
const ok = (data: unknown) => ({ succeeded: true, data });
const paged = (data: unknown[]) => ({ ...ok(data), pageNumber: 1, pageSize: 50, totalCount: data.length });

describe('OpeningStockPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<OpeningStockPage>;
  let el: HTMLElement;

  async function open(query: Record<string, string> = {}): Promise<void> {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        AppShell,
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
      ],
    });
    const session = TestBed.inject(AppSession);
    session.branches.set([{ id: 'b-1', name: 'Main' }]);
    session.branchId.set('b-1');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OpeningStockPage);
    el = fixture.nativeElement;
    fixture.detectChanges();

    const search = http.expectOne('/api/v1/Products/search');
    expect(search.request.body.parameter.filter).toEqual({ trackInventory: true, status: 'Active' });
    search.flush(paged([{ id: 'p-1', nameEn: 'Shirt' }, { id: 'p-2', nameEn: 'Rice' }]));
    http
      .expectOne('/api/v1/Units/search')
      .flush(paged([{ id: 'pc', isDecimalAllowed: false }, { id: 'kg', isDecimalAllowed: true }]));
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  async function answerProduct(id: string): Promise<void> {
    http.expectOne('/api/v1/Products/' + id).flush(
      ok({
        id,
        nameEn: id,
        unitId: id === 'p-2' ? 'kg' : 'pc',
        unitSymbol: 'x',
        variants: id === 'p-1' ? [{ id: 'v-1', name: 'Small', status: 'Active' }] : [],
      }),
    );
    await settle();
  }

  async function fill(id: string, text: string): Promise<void> {
    const field = el.querySelector<HTMLInputElement>('#' + id)!;
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
  }

  async function review(): Promise<void> {
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
  }

  const confirm = () => el.querySelector<HTMLButtonElement>('.foot button:last-child')!.click();

  afterEach(() => http.verify());

  it('opens on the branch and the linked product, and asks for its variant', async () => {
    await open({ product: 'p-1' });
    await answerProduct('p-1');
    expect(el.querySelector<HTMLSelectElement>('#os-branch')!.value).toBe('b-1');
    expect(el.querySelector<HTMLSelectElement>('#os-product')!.value).toBe('p-1');

    await fill('os-qty', '4');
    await review();
    expect(el.querySelector('.slip')).toBeNull();
    expect(el.querySelector('#os-variant')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('cannot go to the review while the product is loading', async () => {
    await open();
    await fill('os-qty', '4');
    await fill('os-product', 'p-2');
    await review();
    expect(el.querySelector('.slip')).toBeNull();
    await answerProduct('p-2');
    await review();
    expect(el.querySelector('.slip')).not.toBeNull();
  });

  it('allows 0.5 only when the unit does, and retries with the same request id', async () => {
    await open({ product: 'p-2' });
    await answerProduct('p-2');
    await fill('os-qty', '2.5');
    await review();

    confirm();
    const first = http.expectOne(URL);
    expect(first.request.body).toMatchObject({
      branchId: 'b-1',
      productId: 'p-2',
      productVariantId: null,
      quantity: 2.5,
    });
    first.flush(null, { status: 503, statusText: 'Unavailable' });
    await settle();
    expect(el.querySelector('.vd-banner')!.textContent).toContain('errors.failed');

    confirm();
    const second = http.expectOne(URL);
    expect(second.request.body.requestId).toBe(first.request.body.requestId);
    second.flush(ok('m-1'));
    await settle();
    expect(el.querySelector('.success')).not.toBeNull();
  });

  it('says so when the item was already counted at this branch', async () => {
    await open({ product: 'p-2' });
    await answerProduct('p-2');
    await fill('os-qty', '1');
    await review();
    confirm();
    http
      .expectOne(URL)
      .flush(
        { succeeded: false, message: 'Stock is already initialized for this item.' },
        { status: 400, statusText: 'Bad Request' },
      );
    await settle();
    expect(el.querySelector('.vd-banner')!.textContent).toContain('errors.alreadyCounted');
  });
});
