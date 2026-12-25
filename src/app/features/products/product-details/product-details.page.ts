import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideLayers, LucideLock, LucidePencil, LucidePlus } from '@lucide/angular';
import { catchError, firstValueFrom, map, Observable, of } from 'rxjs';

import { ProductVariantsService } from '../../../core/services/catalog/product-variants/product-variants.service';
import { ProductsService } from '../../../core/services/catalog/products/products.service';
import { TenantsService } from '../../../core/services/tenant/tenants/tenants.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { LoadError } from '../../../shared/components/app';
import { injectDrawer, ToastService, VdButton } from '../../../shared/components/ui';
import { currentSubscription } from '../../../shared/mappers/billing';
import { toProduct, toVariant, toVariantRequest } from '../../../shared/mappers/product';
import { ProductStock } from '../../inventory/components/product-stock/product-stock';
import { ProductThumb } from '../components/product-thumb/product-thumb';
import { ShelfTag } from '../components/shelf-tag/shelf-tag';
import { VariantDrawer, VariantDrawerData } from '../components/variant-drawer/variant-drawer';
import { duplicateField, hasProductStock } from '../product-errors';
import { formatMoney, Variant, VariantForm, VariantSaveResult } from '../products.models';

type Tab = 'details' | 'variants' | 'stock';

/**
 * One product (/products/:id): Details, Variants and Stock tabs.
 * Variants show as tags on a rail above their table; each one is added
 * on its own in a drawer. Without variants in the plan, the tab explains it.
 */
@Component({
  selector: 'app-product-details-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    LoadError,
    ProductStock,
    ProductThumb,
    ShelfTag,
    LucideLayers,
    LucideLock,
    LucidePencil,
    LucidePlus,
  ],
  templateUrl: './product-details.page.html',
  styleUrl: './product-details.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/products/<lang>.json (keys start with "products.").
  providers: [provideTranslocoScope('products')],
})
export class ProductDetailsPage {
  private readonly shell = inject(AppShell);
  private readonly injector = inject(Injector);
  private readonly openDrawer = injectDrawer();
  protected readonly session = inject(AppSession);
  protected readonly money = formatMoney;

  protected readonly productId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  private readonly api = inject(ProductsService);
  private readonly variantsApi = inject(ProductVariantsService);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);

  /** The product comes with its variants and images. */
  private readonly data = rxResource({ stream: () => this.api.getById(this.productId) });

  /** "ready" whenever there is data, so a refresh after a change doesn't flash the skeleton. */
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.hasValue() ? 'ready' : this.data.error() ? 'error' : 'loading',
  );
  protected readonly product = computed(() =>
    this.data.hasValue() ? toProduct(this.data.value()) : null,
  );
  protected readonly variants = computed(() =>
    this.data.hasValue()
      ? [...this.data.value().variants]
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt)) // in the order they were added
          .map(toVariant)
      : [],
  );
  /** Activating or deactivating is on its way. */
  protected readonly changing = signal(false);

  /** The plan includes product variants. Taken as yes until (or unless) the plan can't be read. */
  protected readonly variantsAllowed = toSignal(
    inject(TenantsService)
      .getCurrent({ tenantSubscription: true })
      .pipe(
        map((tenant) => currentSubscription(tenant)?.allowVariants ?? true),
        catchError(() => of(true)),
      ),
    { initialValue: true },
  );
  /** The variant saved last: its tag stamps in and its row flashes. */
  protected readonly newVariantId = signal<string | null>(null);

  protected readonly tab = signal<Tab>('variants');

  constructor() {
    // Top bar: "Products › Linen shirt".
    effect(() => {
      const name = this.product()?.nameEn;
      const title = name ? { text: name } : { key: 'nav.products' };
      this.shell.setPage(title, [{ key: 'nav.products', link: '/products' }, title]);
    });
  }

  protected load(): void {
    this.data.reload();
  }

  protected toggleActive(): void {
    this.change(
      this.product()?.active
        ? this.api.deactivate(this.productId)
        : this.api.activate(this.productId),
    );
  }

  protected toggleVariant(variant: Variant): void {
    this.change(
      variant.active
        ? this.variantsApi.deactivate(variant.id)
        : this.variantsApi.activate(variant.id),
    );
  }

  /** Runs a change on the product or a variant, then refreshes the page. */
  private change(request$: Observable<boolean>): void {
    if (this.changing()) return;
    this.changing.set(true);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.changing.set(false);
        this.data.reload();
        this.toast.success(this.t('changed'));
      },
      error: () => {
        this.changing.set(false);
        this.toast.error(this.t('actionFailed'));
      },
    });
  }

  protected openVariant(variant?: Variant): void {
    const p = this.product();
    if (!p) return;
    const data: VariantDrawerData = {
      productName: p.nameEn,
      defaults: { price: p.sellingPrice, cost: p.costPrice ?? 0, sku: p.sku },
      showCost: this.session.canViewCost(),
      variant,
      save: (value) => this.saveVariant(value, variant),
    };
    this.openDrawer<VariantForm, VariantDrawerData, VariantDrawer>(VariantDrawer, {
      data,
      injector: this.injector,
    }).closed.subscribe((saved) => {
      if (saved) this.tab.set('variants');
    });
  }

  /** Called by the drawer's Save. Return what happened; the drawer shows it. */
  protected async saveVariant(value: VariantForm, existing?: Variant): Promise<VariantSaveResult> {
    const request = toVariantRequest(value);
    try {
      const id = await firstValueFrom(
        existing
          ? this.variantsApi.update(existing.id, request)
          : this.variantsApi.create(this.productId, request),
      );
      this.newVariantId.set(id);
      this.data.reload();
      this.toast.success(this.t('variantSaved'));
      return 'saved';
    } catch (error) {
      if (hasProductStock(error)) return 'hasStock';
      const field = duplicateField(error);
      return field ? `${field}Taken` : 'failed';
    }
  }

  private t(key: string): string {
    return this.transloco.translate('products.details.' + key);
  }
}
