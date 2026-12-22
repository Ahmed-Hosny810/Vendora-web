import { Dialog } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  form,
  FormField,
  maxLength,
  min,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideCheck, LucideCircleExclamationPoint, LucideLock, LucidePlus } from '@lucide/angular';
import { catchError, firstValueFrom, forkJoin, map, Observable, of, switchMap } from 'rxjs';

import { CategoriesService } from '../../../core/services/catalog/categories/categories.service';
import { ProductImagesService } from '../../../core/services/catalog/product-images/product-images.service';
import { ProductsService } from '../../../core/services/catalog/products/products.service';
import { TaxRatesService } from '../../../core/services/catalog/tax-rates/tax-rates.service';
import { UnitsService } from '../../../core/services/catalog/units/units.service';
import { TenantsService } from '../../../core/services/tenant/tenants/tenants.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { FormSection, PageHead } from '../../../shared/components/app';
import { ToastService, VdButton } from '../../../shared/components/ui';
import { toCategoryRequest } from '../../../shared/mappers/catalog';
import {
  taxRateLabel,
  toProduct,
  toProductForm,
  toProductRequest,
} from '../../../shared/mappers/product';
import { isDuplicate } from '../../catalog/catalog-errors';
import { ImagePicker } from '../components/image-picker/image-picker';
import { ProductCardPreview } from '../components/product-card-preview/product-card-preview';
import {
  QuickCategory,
  QuickCategoryData,
  QuickCategoryDialog,
} from '../components/quick-category-dialog/quick-category-dialog';
import { ShelfTag } from '../components/shelf-tag/shelf-tag';
import { duplicateField, isProductLimitReached } from '../product-errors';
import { PRODUCT_LIMITS, ProductForm, SelectOption } from '../products.models';

const EMPTY_PRODUCT: ProductForm = {
  nameEn: '',
  nameAr: '',
  categoryId: '',
  unitId: '',
  sku: '',
  barcode: '',
  costPrice: 0,
  sellingPrice: 0,
  taxRateId: '',
  trackInventory: true,
};

/** Error keys under products.form.errors for the fields that can fail. */
type FieldKey = 'nameEn' | 'categoryId' | 'unitId' | 'taxRateId' | 'costPrice' | 'sellingPrice';

/**
 * Add a product (/products/new) or edit one (/products/:id/edit).
 * Five numbered sections; beside them, a swinging shelf tag and the POS card,
 * both live. Cost and margin are hidden from cashiers.
 */
@Component({
  selector: 'app-product-form-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    FormField,
    VdButton,
    PageHead,
    FormSection,
    ImagePicker,
    ShelfTag,
    ProductCardPreview,
    LucideCheck,
    LucideCircleExclamationPoint,
    LucideLock,
    LucidePlus,
  ],
  templateUrl: './product-form.page.html',
  styleUrl: './product-form.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/products/<lang>.json (keys start with "products.").
  providers: [provideTranslocoScope('products')],
})
export class ProductFormPage {
  private readonly dialog = inject(Dialog);
  private readonly injector = inject(Injector);
  protected readonly session = inject(AppSession);
  protected readonly limits = PRODUCT_LIMITS;

  private readonly productsApi = inject(ProductsService);
  private readonly imagesApi = inject(ProductImagesService);
  private readonly categoriesApi = inject(CategoriesService);
  private readonly unitsApi = inject(UnitsService);
  private readonly taxRatesApi = inject(TaxRatesService);
  private readonly tenants = inject(TenantsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly route = inject(ActivatedRoute).snapshot;
  /** Set when editing (/products/:id/edit). */
  protected readonly productId = this.route.paramMap.get('id');

  /** The selects' options (and the product, when editing) are still loading. */
  protected readonly loading = signal(true);
  /** A category made in the "New category" dialog goes last on the POS. */
  private nextSortOrder = 0;
  protected readonly categories = signal<SelectOption[]>([]);
  protected readonly units = signal<SelectOption[]>([]);
  /** Label like "Standard (14%)". */
  protected readonly taxRates = signal<SelectOption[]>([]);
  /** The business tracks inventory: the switch starts on (and says so). */
  protected readonly businessTracksInventory = signal(true);
  /** The saved image when editing. */
  protected readonly currentImageUrl = signal<string | null>(null);
  private currentImageId: string | null = null;
  protected readonly status = signal<'idle' | 'saving' | 'failed' | 'limit'>('idle');
  /** The field another product already uses. */
  protected readonly duplicate = signal<'sku' | 'barcode' | null>(null);

  /** The picked image: File = new, null = removed, undefined = unchanged. */
  protected readonly imageFile = signal<File | null | undefined>(undefined);
  /** Preview of the picked image for the POS card. */
  protected readonly imagePreview = signal<string | null>(null);

  protected readonly model = signal<ProductForm>({ ...EMPTY_PRODUCT });

  protected readonly productForm = form(this.model, (f) => {
    validate(f.nameEn, ({ value }) => (value().trim() ? null : { kind: 'required' }));
    maxLength(f.nameEn, PRODUCT_LIMITS.name);
    maxLength(f.nameAr, PRODUCT_LIMITS.name);
    required(f.categoryId);
    required(f.unitId);
    required(f.taxRateId);
    maxLength(f.sku, PRODUCT_LIMITS.sku);
    maxLength(f.barcode, PRODUCT_LIMITS.barcode);
    required(f.sellingPrice);
    min(f.sellingPrice, 0);
    required(f.costPrice);
    min(f.costPrice, 0);
    validate(f.sellingPrice, ({ value, valueOf }) =>
      value() < valueOf(f.costPrice) ? { kind: 'belowCost' } : null,
    );
  });

  protected readonly saving = computed(() => this.status() === 'saving');
  protected readonly tried = signal(false);

  /** Fields that show an error now (touched and invalid). */
  protected readonly errors = computed(() => {
    const keys: FieldKey[] = [
      'nameEn',
      'categoryId',
      'unitId',
      'costPrice',
      'sellingPrice',
      'taxRateId',
    ];
    return keys.filter((key) => {
      if (key === 'costPrice' && !this.session.canViewCost()) return false;
      const field = this.productForm[key]();
      return field.touched() && field.invalid();
    });
  });

  /** Error key for the selling price, under products.form.errors. */
  protected readonly sellingPriceError = computed(() =>
    this.productForm.sellingPrice().errors()[0]?.kind === 'belowCost' ? 'belowCost' : 'price',
  );

  protected readonly categoryName = computed(
    () => this.categories().find((c) => c.id === this.model().categoryId)?.label ?? '',
  );

  constructor() {
    const page = this.productId ? 'pages.editProduct' : 'pages.addProduct';
    inject(AppShell).setPage({ key: page }, [
      { key: 'nav.products', link: '/products' },
      { key: page },
    ]);

    this.load();
  }

  /** The selects offer only active categories and tax rates: the server refuses the others. */
  private load(): void {
    forkJoin({
      categories: this.categoriesApi.listAll(),
      units: this.unitsApi.listAll(),
      taxRates: this.taxRatesApi.list(),
      product: this.productId ? this.productsApi.getById(this.productId) : of(null),
      // Only sets where the Track inventory switch starts, so the form works without it.
      tenant: this.tenants.getCurrent().pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ categories, units, taxRates, product, tenant }) => {
          const activeRates = taxRates.filter((r) => r.isActive);
          this.categories.set(
            categories
              .filter((c) => c.status === 'Active')
              .map((c) => ({ id: c.id, label: c.nameEn })),
          );
          this.units.set(units.map((u) => ({ id: u.id, label: `${u.name} (${u.symbol})` })));
          this.taxRates.set(
            activeRates.map((r) => ({ id: r.id, label: taxRateLabel(r.name, r.rate) })),
          );
          this.nextSortOrder = Math.max(-1, ...categories.map((c) => c.sortOrder)) + 1;

          const tracks = tenant ? tenant.inventoryMode === 'TrackStock' : true;
          this.businessTracksInventory.set(tracks);

          if (product) {
            const saved = toProduct(product);
            this.fill(toProductForm(saved));
            this.currentImageUrl.set(saved.imageUrl);
            this.currentImageId = saved.imageId;
          } else {
            this.fill({
              ...EMPTY_PRODUCT,
              // From "Save and add product" on Categories.
              categoryId: this.route.queryParamMap.get('category') ?? '',
              taxRateId: activeRates.find((r) => r.isDefault)?.id ?? '',
              trackInventory: tracks,
            });
          }
          this.loading.set(false);
        },
        error: () => {
          this.toast.error(this.t('errors.loadFailed'));
          void this.router.navigateByUrl('/products');
        },
      });
  }

  /** A category or tax rate that is no longer offered is left empty, so the user picks another. */
  private fill(value: ProductForm): void {
    const offered = (options: SelectOption[], id: string) =>
      options.some((o) => o.id === id) ? id : '';
    this.model.set({
      ...value,
      categoryId: offered(this.categories(), value.categoryId),
      taxRateId: offered(this.taxRates(), value.taxRateId),
    });
  }

  protected hasError(key: FieldKey): boolean {
    return this.errors().includes(key);
  }

  protected onImage(file: File | null | undefined): void {
    const old = this.imagePreview();
    if (old) URL.revokeObjectURL(old);
    this.imageFile.set(file);
    this.imagePreview.set(file ? URL.createObjectURL(file) : null);
  }

  /** The POS card shows the newly picked image, else the saved one (unless removed). */
  protected readonly cardImage = computed(() => {
    if (this.imageFile() === null) return null;
    return this.imagePreview() ?? this.currentImageUrl();
  });

  protected openQuickCategory(): void {
    const data: QuickCategoryData = {
      categories: this.categories(),
      create: (value) => this.createCategory(value),
    };
    this.dialog
      .open<string, QuickCategoryData, QuickCategoryDialog>(QuickCategoryDialog, {
        data,
        injector: this.injector,
      })
      .closed.subscribe((id) => {
        if (id) this.model.update((m) => ({ ...m, categoryId: id }));
      });
  }

  /** Called by the "New category" dialog. Resolve with the new id, 'duplicate' or 'failed'. */
  protected async createCategory(value: QuickCategory): Promise<string | 'duplicate' | 'failed'> {
    try {
      const id = await firstValueFrom(
        this.categoriesApi.create(
          toCategoryRequest({ ...value, sortOrder: this.nextSortOrder, visible: true }),
        ),
      );
      this.nextSortOrder++;
      this.categories.update((list) => [...list, { id, label: value.nameEn.trim() }]);
      this.session.reloadWorkspace();
      return id;
    } catch (error) {
      return isDuplicate(error) ? 'duplicate' : 'failed';
    }
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) return;
    this.tried.set(true);
    this.duplicate.set(null);

    await submit(this.productForm, async () => {
      this.status.set('saving');
      const request = toProductRequest(this.model());
      const request$ = this.productId
        ? this.productsApi.update(this.productId, request)
        : this.productsApi.create(request);

      // The image needs the product's id, so it goes second. If it fails the product is still saved.
      const save$ = request$.pipe(
        switchMap((id) =>
          this.saveImage(id).pipe(
            map(() => ({ id, imageSaved: true })),
            catchError(() => of({ id, imageSaved: false })),
          ),
        ),
      );

      save$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: ({ id, imageSaved }) => this.saved(id, imageSaved),
        error: (error) => {
          // A used code is a field problem; the plan limit and other failures are the banner.
          const field = duplicateField(error);
          this.duplicate.set(field);
          this.status.set(field ? 'idle' : isProductLimitReached(error) ? 'limit' : 'failed');
          if (field) {
            const id = field === 'sku' ? 'p-sku' : 'p-bc';
            // After the fields unlock.
            setTimeout(() => document.getElementById(id)?.focus());
          }
        },
      });
    });

    if (this.errors().length) {
      const first = {
        nameEn: 'p-en',
        categoryId: 'p-cat',
        unitId: 'p-unit',
        costPrice: 'p-cost',
        sellingPrice: 'p-price',
        taxRateId: 'p-tax',
      }[this.errors()[0]];
      document.getElementById(first)?.focus();
    }
  }

  /** Uploads the picked image, or deletes the saved one if it was removed. */
  private saveImage(productId: string): Observable<unknown> {
    const file = this.imageFile();
    if (file === undefined) return of(null); // unchanged

    const deleteOld$ = this.currentImageId ? this.imagesApi.delete(this.currentImageId) : of(true);
    if (file === null) return deleteOld$;

    return this.imagesApi.uploadMain(productId, file).pipe(
      // The new image is already the main one, so a failed delete changes nothing on screen.
      switchMap(() => deleteOld$.pipe(catchError(() => of(false)))),
    );
  }

  private saved(id: string, imageSaved: boolean): void {
    this.session.reloadWorkspace();
    if (imageSaved) {
      this.toast.success(this.t('saved'));
    } else {
      this.toast.warning(this.t('imageFailedTitle'), {
        body: this.t('imageFailedText'),
        action: this.t('editTitle'),
        onAction: () => void this.router.navigate(['/products', id, 'edit']),
        duration: 0,
      });
    }
    void this.router.navigate(['/products', id]);
  }

  private t(key: string): string {
    return this.transloco.translate('products.form.' + key);
  }
}
