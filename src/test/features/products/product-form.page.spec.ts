import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TokenResponse } from '../../../app/core/models/identity/token.dto';
import { ProductFormPage } from '../../../app/features/products/product-form/product-form.page';
import { TokenStoreService } from '../../../app/core/services/identity/token-store/token-store.service';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';
import { ToastService } from '../../../app/shared/components/ui';
import { makeJwt } from '../../helpers/make-jwt';

const ok = (data: unknown) => ({ succeeded: true, data });
const paged = (data: unknown[]) => ({ ...ok(data), pageNumber: 1, pageSize: 50, totalCount: data.length });

const PRODUCT = {
  id: 'p-1',
  categoryId: 'c-old',
  unitId: 'u-1',
  taxRateId: 'r-1',
  nameEn: 'Coffee',
  nameAr: null,
  sku: 'C-1',
  barcode: null,
  costPrice: 40,
  sellingPrice: 60,
  trackInventory: false,
  status: 'Active',
  variants: [],
  images: [{ id: 'i-old', imageUrl: 'old.jpg', sortOrder: 0, isMain: true }],
};

describe('ProductFormPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<ProductFormPage>;
  let el: HTMLElement;

  afterEach(() => TestBed.inject(TokenStoreService).clear());

  /** Opens the page signed in as inventory staff: they see cost, and nothing else is loaded. */
  async function open(params: { id?: string; category?: string }): Promise<void> {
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
              paramMap: convertToParamMap(params.id ? { id: params.id } : {}),
              queryParamMap: convertToParamMap(params.category ? { category: params.category } : {}),
            },
          },
        },
      ],
    });
    TestBed.inject(TokenStoreService).save({
      access_token: 'a',
      expires_in: 3600,
      id_token: makeJwt({ role: 'InventoryStaff' }),
    } as TokenResponse);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProductFormPage);
    el = fixture.nativeElement;
    fixture.detectChanges();

    http.expectOne('/api/v1/Categories/search').flush(
      paged([
        { id: 'c-1', nameEn: 'Drinks', sortOrder: 0, status: 'Active' },
        { id: 'c-old', nameEn: 'Old', sortOrder: 1, status: 'Inactive' },
      ]),
    );
    http.expectOne('/api/v1/Units/search').flush(paged([{ id: 'u-1', name: 'Piece', symbol: 'pc' }]));
    http.expectOne((r) => r.url === '/api/v1/TaxRates').flush(
      ok([
        { id: 'r-1', name: 'VAT', rate: 14, isDefault: true, isActive: true },
        { id: 'r-2', name: 'Old', rate: 10, isDefault: false, isActive: false },
      ]),
    );
    http
      .expectOne((r) => r.url === '/api/v1/Tenants/me')
      .flush(null, { status: 403, statusText: 'Forbidden' });
    if (params.id) http.expectOne(`/api/v1/Products/${params.id}`).flush(ok(PRODUCT));
    await fixture.whenStable();
  }

  const value = (id: string) => el.querySelector<HTMLInputElement>('#' + id)!.value;

  async function fill(id: string, text: string): Promise<void> {
    const field = el.querySelector<HTMLInputElement>('#' + id)!;
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
  }

  async function submit(): Promise<void> {
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  }

  it('new product: picks the category from the link and the default tax rate', async () => {
    await open({ category: 'c-1' });
    expect(value('p-cat')).toBe('c-1');
    expect(value('p-tax')).toBe('r-1');
    // "Choose…" + the active ones only.
    expect(el.querySelectorAll('#p-cat option').length).toBe(2);
    expect(el.querySelectorAll('#p-tax option').length).toBe(2);
  });

  it('creates the product and opens it', async () => {
    await open({ category: 'c-1' });
    await fill('p-en', 'Coffee');
    await fill('p-unit', 'u-1');
    await fill('p-price', '60');
    await submit();

    const req = http.expectOne('/api/v1/Products');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({
      nameEn: 'Coffee',
      categoryId: 'c-1',
      unitId: 'u-1',
      taxRateId: 'r-1',
      sellingPrice: 60,
      sku: null,
    });
    req.flush(ok('p-9'));
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/products', 'p-9']);
  });

  it('editing: an inactive category must be chosen again before saving', async () => {
    await open({ id: 'p-1' });
    expect(value('p-en')).toBe('Coffee');
    expect(value('p-cat')).toBe('');
    await submit();
    http.expectNone('/api/v1/Products');
    expect(el.querySelector('#p-cat-error')).not.toBeNull();

    await fill('p-cat', 'c-1');
    await submit();
    const req = http.expectOne('/api/v1/Products');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toMatchObject({ productId: 'p-1', categoryId: 'c-1', costPrice: 40 });
  });

  it('refuses a selling price below the cost, also when the cost changes later', async () => {
    await open({ category: 'c-1' });
    await fill('p-en', 'Coffee');
    await fill('p-unit', 'u-1');
    await fill('p-cost', '40');
    await fill('p-price', '30');
    await submit();
    http.expectNone('/api/v1/Products');
    expect(el.querySelector('#p-price-error')!.textContent).toContain('errors.belowCost');

    await fill('p-price', '40');
    expect(el.querySelector('#p-price-error')).toBeNull();
    await fill('p-cost', '50');
    expect(el.querySelector('#p-price-error')).not.toBeNull();
  });

  describe('image', () => {
    const IMAGES = '/api/v1/ProductImages';
    const png = (size = 3) => new File([new Uint8Array(size)], 'photo.png', { type: 'image/png' });

    /** Edits the product with a valid category, so it can be saved. */
    async function edit(): Promise<void> {
      vi.stubGlobal(
        'URL',
        Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }),
      );
      await open({ id: 'p-1' });
      await fill('p-cat', 'c-1');
    }

    async function pick(file: File): Promise<void> {
      const input = el.querySelector<HTMLInputElement>('app-image-picker input')!;
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    }

    async function save(): Promise<void> {
      await submit();
      http.expectOne('/api/v1/Products').flush(ok('p-1'));
    }

    const navigate = () => TestBed.inject(Router).navigate;

    it('leaves the image alone when it was not touched', async () => {
      await edit();
      await save();
      http.verify();
      expect(navigate()).toHaveBeenCalledWith(['/products', 'p-1']);
    });

    it('uploads a new image, then deletes the old one', async () => {
      await edit();
      await pick(png());
      await save();
      http
        .expectOne(`${IMAGES}/uploads/start`)
        .flush(ok({ uploadSessionId: 's-1', uploadUrl: 'https://azure/x' }));
      http.expectOne('https://azure/x').flush('');
      http.expectNone(`${IMAGES}/i-old`);
      http.expectOne(`${IMAGES}/uploads/complete`).flush(ok('i-new'));
      expect(navigate()).not.toHaveBeenCalled();

      const remove = http.expectOne(`${IMAGES}/i-old`);
      expect(remove.request.method).toBe('DELETE');
      remove.flush(ok(true));
      expect(navigate()).toHaveBeenCalledWith(['/products', 'p-1']);
    });

    it('deletes the image when it was removed', async () => {
      await edit();
      el.querySelector<HTMLButtonElement>('app-image-picker button')!.click();
      await save();
      http.expectOne(`${IMAGES}/i-old`).flush(ok(true));
      expect(navigate()).toHaveBeenCalledWith(['/products', 'p-1']);
    });

    it('keeps the saved product when the upload fails, and says so', async () => {
      await edit();
      const warning = vi.spyOn(TestBed.inject(ToastService), 'warning');
      await pick(png());
      await save();
      http
        .expectOne(`${IMAGES}/uploads/start`)
        .flush(null, { status: 500, statusText: 'Server Error' });
      expect(warning).toHaveBeenCalled();
      expect(navigate()).toHaveBeenCalledWith(['/products', 'p-1']);
      http.expectNone(`${IMAGES}/i-old`);
    });

    it('refuses a file over 5 MB, and drops the one picked before it', async () => {
      await edit();
      await pick(png());
      await pick(png(5 * 1024 * 1024 + 1));
      expect(el.querySelector('#img-error')!.textContent).toContain('image.tooLarge');
      await save();
      http.verify();
    });
  });

  it('marks the field another product already uses', async () => {
    await open({ category: 'c-1' });
    await fill('p-en', 'Coffee');
    await fill('p-unit', 'u-1');
    await submit();
    http
      .expectOne('/api/v1/Products')
      .flush({ succeeded: false, message: 'Product barcode already exists.' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    expect(el.querySelector('#p-bc')!.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('#p-sku')!.getAttribute('aria-invalid')).toBeNull();
    expect(el.querySelector('#p-dup')).not.toBeNull();
  });
});
