import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductsListPage } from '../../../app/features/products/products-list/products-list.page';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';

const URL = '/api/v1/Products/search';

const row = (id: string) => ({
  id,
  nameAr: null,
  nameEn: `Product ${id}`,
  sku: null,
  barcode: null,
  categoryNameAr: null,
  categoryNameEn: 'Drinks',
  costPrice: null,
  sellingPrice: 10,
  trackInventory: true,
  status: 'Active',
  variantCount: 0,
  mainImageUrl: null,
});

describe('ProductsListPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ProductsListPage>;
  let el: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), AppShell],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProductsListPage);
    el = fixture.nativeElement;
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  /** Lets pending work run, then draws the page. */
  async function settle(ms = 0): Promise<void> {
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
  }

  /** Answers the open request and gives back what it asked for. */
  async function answer(ids: string[], totalCount: number) {
    const req = http.expectOne(URL);
    const { pageNumber, pageSize, filter } = req.request.body.parameter;
    req.flush({ succeeded: true, data: ids.map(row), pageNumber, pageSize, totalCount });
    await settle();
    return { pageNumber, filter };
  }

  const rows = () => el.querySelectorAll('tbody tr').length;
  const next = () => el.querySelectorAll<HTMLButtonElement>('.pager button')[1];

  async function type(text: string): Promise<void> {
    const box = el.querySelector<HTMLInputElement>('input[type=search]')!;
    box.value = text;
    box.dispatchEvent(new Event('input'));
    await settle();
  }

  it('asks for the next page, and keeps the rows on screen while it loads', async () => {
    await settle();
    expect(await answer(['1', '2'], 41)).toEqual({ pageNumber: 1, filter: {} });

    next().click();
    await settle();
    expect(rows()).toBe(2);
    expect(next().disabled).toBe(true);

    expect((await answer(['3'], 41)).pageNumber).toBe(2);
    expect(rows()).toBe(1);
  });

  it('searches once typing pauses, from page 1', async () => {
    await settle();
    await answer(['1'], 41);
    next().click();
    await settle();
    await answer(['2'], 41);

    await type('co');
    await type('coffee ');
    http.expectNone(URL);

    await settle(300);
    expect(await answer(['3'], 1)).toEqual({ pageNumber: 1, filter: { search: 'coffee' } });
    expect(el.querySelector('.pager')).toBeNull();
  });

  it('filters on the server', async () => {
    await settle();
    await answer(['1'], 1);
    el.querySelectorAll<HTMLButtonElement>('.vd-chip')[2].click();
    await settle();
    expect((await answer(['2'], 1)).filter).toEqual({ status: 'Inactive' });
  });

  it('tells "no products yet" from "no match"', async () => {
    await settle();
    await answer(['1'], 1);
    await type('zzz');
    await settle(300);
    await answer([], 0);
    expect(el.querySelector('.no-match')).not.toBeNull();
    expect(el.querySelector('.vd-empty')).toBeNull();

    await type('');
    await settle(300);
    await answer([], 0);
    expect(el.querySelector('.vd-empty')).not.toBeNull();
  });
});
