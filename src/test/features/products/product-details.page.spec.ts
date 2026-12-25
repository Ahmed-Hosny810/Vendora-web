import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProductDetailsPage } from '../../../app/features/products/product-details/product-details.page';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';

const ok = (data: unknown) => ({ succeeded: true, data });
const URL = '/api/v1/ProductVariants';

const variant = (id: string, status: string, createdAt: string) => ({
  id,
  name: id,
  sellingPrice: 60,
  costPrice: 40,
  status,
  createdAt,
});

const PRODUCT = {
  id: 'p-1',
  nameEn: 'Coffee',
  sku: 'C-1',
  costPrice: 40,
  sellingPrice: 60,
  status: 'Active',
  images: [],
  variants: [variant('Large', 'Inactive', '2026-02'), variant('Small', 'Active', '2026-01')],
};

describe('ProductDetailsPage variants', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ProductDetailsPage>;
  let el: HTMLElement;

  async function open(allowVariants = true): Promise<void> {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        AppShell,
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'p-1' }) } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProductDetailsPage);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === '/api/v1/Tenants/me')
      .flush(ok({ tenantSubscriptions: [{ status: 'Active', allowVariants }] }));
    await loadProduct();
  }

  async function loadProduct(): Promise<void> {
    fixture.detectChanges();
    http.expectOne('/api/v1/Products/p-1').flush(ok(PRODUCT));
    await fixture.whenStable();
  }

  const drawer = () => document.querySelector<HTMLFormElement>('app-variant-drawer form')!;

  async function addVariant(name: string): Promise<void> {
    el.querySelector<HTMLButtonElement>('.head button:last-of-type')!.click();
    await fixture.whenStable();
    const field = drawer().querySelector<HTMLInputElement>('#v-name')!;
    field.value = name;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    drawer().dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }

  afterEach(() => {
    http.verify();
    document.querySelectorAll('.cdk-overlay-container').forEach((o) => o.remove());
  });

  it('lists them in the order they were added, and switches one off or on', async () => {
    await open();
    const names = [...el.querySelectorAll('.vname')].map((n) => n.textContent!.trim());
    expect(names).toEqual(['Small', 'Large']);

    const toggles = el.querySelectorAll<HTMLButtonElement>('.actions button:last-child');
    toggles[0].click();
    const off = http.expectOne(`${URL}/deactivate`);
    expect(off.request.body).toEqual({ variantId: 'Small' });
    off.flush(ok(true));
    await loadProduct();

    toggles[1].click();
    const on = http.expectOne(`${URL}/activate`);
    expect(on.request.body).toEqual({ variantId: 'Large' });
    on.flush(ok(true));
    await loadProduct();
  });

  it('adds a variant, starting from the product prices', async () => {
    await open();
    await addVariant(' Medium ');
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      productId: 'p-1',
      name: 'Medium',
      sku: null,
      barcode: null,
      sellingPrice: 60,
      costPrice: 40,
      optionKey1: null,
      optionValue1: null,
      optionKey2: null,
      optionValue2: null,
    });
    req.flush(ok('v-9'));
    await fixture.whenStable();
    await loadProduct();
  });

  it('explains that the first variant has to wait while the product has stock', async () => {
    await open();
    await addVariant('Medium');
    http
      .expectOne(URL)
      .flush(
        { succeeded: false, message: 'This product still has stock. Bring it to 0 before…' },
        { status: 400, statusText: 'Bad Request' },
      );
    await vi.waitFor(() =>
      expect(drawer().querySelector('.vd-banner')!.textContent).toContain('hasStock'),
    );
  });

  it('marks the code another variant already uses', async () => {
    await open();
    await addVariant('Medium');
    http
      .expectOne(URL)
      .flush(
        { succeeded: false, message: 'Variant SKU already exists.' },
        { status: 400, statusText: 'Bad Request' },
      );
    // The drawer lives outside the page's fixture, so wait for it to redraw.
    await vi.waitFor(() =>
      expect(drawer().querySelector('#v-sku')!.getAttribute('aria-invalid')).toBe('true'),
    );
    expect(drawer().querySelector('#v-bc')!.getAttribute('aria-invalid')).toBeNull();
  });

  it('shows the locked card when the plan has no variants', async () => {
    await open(false);
    expect(el.querySelector('.locked')).not.toBeNull();
    expect(el.querySelector('.vname')).toBeNull();
  });
});
