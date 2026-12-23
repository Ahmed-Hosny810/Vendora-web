import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { form, FormField, required, submit, validate } from '@angular/forms/signals';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import {
  LucideArrowLeft,
  LucideArrowRight,
  LucideCheck,
  LucideCircleExclamationPoint,
  LucideInfo,
  LucidePackage,
  LucidePlus,
} from '@lucide/angular';
import { forkJoin } from 'rxjs';

import { ProductsService } from '../../../core/services/catalog/products/products.service';
import { UnitsService } from '../../../core/services/catalog/units/units.service';
import { StockBalancesService } from '../../../core/services/inventory/stock-balances/stock-balances.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { FormSection, LoadError, PageHead } from '../../../shared/components/app';
import { ToastService, VdButton } from '../../../shared/components/ui';
import { toOpeningStockRequest, toStockProduct } from '../../../shared/mappers/stock';
import { fetchAllPages, MAX_PAGE_SIZE } from '../../../shared/utils/fetch-all-pages';
import { StepLine } from '../components/step-line/step-line';
import { StockCrate } from '../components/stock-crate/stock-crate';
import { isAlreadyCounted } from '../inventory-errors';
import { OpeningStockForm } from '../inventory.models';

type Step = 'form' | 'review' | 'done';

/** Fields that can show an error (keys under inventory.opening.errors, except quantity). */
type FieldKey = 'branchId' | 'productId' | 'variantId' | 'quantity' | 'lowStockThreshold';

/**
 * Opening stock (/inventory/opening): the first count of one item at one branch.
 * Three steps on one page: the form (branch, item, quantities) → a review slip → saved.
 * Later changes to stock are adjustments, not opening stock.
 */
@Component({
  selector: 'app-opening-stock-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    FormField,
    VdButton,
    PageHead,
    FormSection,
    LoadError,
    StepLine,
    StockCrate,
    LucideArrowLeft,
    LucideArrowRight,
    LucideCheck,
    LucideCircleExclamationPoint,
    LucideInfo,
    LucidePackage,
    LucidePlus,
  ],
  templateUrl: './opening-stock.page.html',
  styleUrl: './opening-stock.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/inventory/<lang>.json (keys start with "inventory.").
  providers: [provideTranslocoScope('inventory')],
})
export class OpeningStockPage {
  protected readonly session = inject(AppSession);

  private readonly productsApi = inject(ProductsService);
  private readonly unitsApi = inject(UnitsService);
  private readonly stockApi = inject(StockBalancesService);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);

  /** Active products that track inventory, and every unit (for "allows 0.5"). */
  private readonly data = rxResource({
    stream: () =>
      forkJoin({
        products: fetchAllPages((page) =>
          this.productsApi.search(page, MAX_PAGE_SIZE, { trackInventory: true, status: 'Active' }),
        ),
        units: this.unitsApi.listAll(),
      }),
  });
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.hasValue() ? 'ready' : this.data.error() ? 'error' : 'loading',
  );
  protected readonly products = computed(() =>
    this.data.hasValue()
      ? this.data
          .value()
          .products.map((p) => ({ id: p.id, name: p.nameEn }))
          .sort((a, b) => a.name.localeCompare(b.name))
      : [],
  );

  /** 'alreadyCounted' and 'failed' show a banner on the review step. */
  protected readonly saveStatus = signal<'idle' | 'saving' | 'alreadyCounted' | 'failed'>('idle');

  protected readonly step = signal<Step>('form');
  protected readonly tried = signal(false);

  protected readonly model = signal<OpeningStockForm>({
    branchId: this.session.branchId() ?? '',
    // A product's page links here with ?product=<id>.
    productId: inject(ActivatedRoute).snapshot.queryParamMap.get('product') ?? '',
    variantId: '',
    quantity: 0,
    lowStockThreshold: 0,
  });

  /** The picked product's unit and variants, loaded when it is picked. */
  private readonly picked = rxResource({
    params: () => (this.data.hasValue() && this.model().productId) || undefined,
    stream: ({ params }) => this.productsApi.getById(params),
  });
  protected readonly product = computed(() =>
    this.picked.hasValue() && this.data.hasValue()
      ? toStockProduct(this.picked.value(), this.data.value().units)
      : undefined,
  );
  /** The form waits for it: the unit and variants decide what is valid. */
  protected readonly productLoading = this.picked.isLoading;

  /** Sent with the request, so pressing Confirm again never counts the stock twice. */
  private requestId = '';

  protected readonly stockForm = form(this.model, (f) => {
    required(f.branchId);
    required(f.productId);
    // Only needed when the product has variants.
    validate(f.variantId, ({ value }) =>
      this.product()?.variants.length && !value() ? { kind: 'required' } : null,
    );
    // More than 0; whole numbers unless the unit allows fractions.
    validate(f.quantity, ({ value }) => {
      const qty = value();
      if (!(qty > 0)) return { kind: 'min' };
      return this.wholeOnly() && !Number.isInteger(qty) ? { kind: 'whole' } : null;
    });
    // 0 or more (0 turns the warning off).
    validate(f.lowStockThreshold, ({ value }) => {
      const low = value();
      if (!(low >= 0)) return { kind: 'min' };
      return this.wholeOnly() && !Number.isInteger(low) ? { kind: 'whole' } : null;
    });
  });

  /** The picked product's unit can't be split (pieces, boxes…). */
  protected readonly wholeOnly = computed(() => !(this.product()?.allowFractions ?? false));

  /** Fields that show an error now (touched and invalid). */
  protected readonly errors = computed(() => {
    const keys: FieldKey[] = [
      'branchId',
      'productId',
      'variantId',
      'quantity',
      'lowStockThreshold',
    ];
    return keys.filter((key) => {
      const field = this.stockForm[key]();
      return field.touched() && field.invalid();
    });
  });

  /** "quantity" / "whole" for the two number fields' error text. */
  protected errorKind(key: 'quantity' | 'lowStockThreshold'): string {
    return this.stockForm[key]()
      .errors()
      .some((e) => e.kind === 'whole')
      ? 'whole'
      : key;
  }

  /** ① Select item until a product is picked, then ② Enter quantities. */
  protected readonly currentStep = computed(() => {
    switch (this.step()) {
      case 'form':
        return this.model().productId ? 2 : 1;
      case 'review':
        return 3;
      default:
        return 4;
    }
  });

  /** What the review slip and the success message show. */
  protected readonly summary = computed(() => {
    const m = this.model();
    const p = this.product();
    const variant = p?.variants.find((v) => v.id === m.variantId)?.name ?? '';
    return {
      branch: this.session.branches().find((b) => b.id === m.branchId)?.name ?? '',
      product: p?.name ?? '',
      variant,
      item: variant ? `${p?.name} · ${variant}` : (p?.name ?? ''),
      quantity: m.quantity,
      unit: p ? `${p.unitName} (${p.unitSymbol})` : '',
      unitSymbol: p?.unitSymbol ?? '',
      low: m.lowStockThreshold,
    };
  });

  constructor() {
    inject(AppShell).setPage({ key: 'pages.openingStock' }, [
      { key: 'nav.inventory', link: '/inventory' },
      { key: 'pages.openingStock' },
    ]);

    // Start on the branch picked in the top bar (it may load after this page).
    effect(() => {
      const branchId = this.session.branchId();
      if (branchId && !untracked(this.model).branchId) {
        this.model.update((m) => ({ ...m, branchId }));
      }
    });

    // A new product clears a variant that belongs to the old one.
    effect(() => {
      const variants = this.product()?.variants ?? [];
      const variantId = untracked(this.model).variantId;
      if (variantId && !variants.some((v) => v.id === variantId)) {
        this.model.update((m) => ({ ...m, variantId: '' }));
      }
    });

    // The product couldn't be read: nothing is picked, and choosing it again retries.
    effect(() => {
      if (!this.picked.error()) return;
      this.toast.error(this.transloco.translate('inventory.opening.errorTitle'));
      this.model.update((m) => ({ ...m, productId: '' }));
    });
  }

  protected load(): void {
    this.data.reload();
  }

  protected hasError(key: FieldKey): boolean {
    return this.errors().includes(key);
  }

  /** "Review": check the form, then show the slip. */
  protected async toReview(event: Event): Promise<void> {
    event.preventDefault();
    if (this.productLoading()) return;
    this.tried.set(true);
    await submit(this.stockForm, async () => {
      this.saveStatus.set('idle');
      this.requestId = crypto.randomUUID();
      this.step.set('review');
      window.scrollTo({ top: 0 });
    });
    if (this.errors().length) {
      const first = {
        branchId: 'os-branch',
        productId: 'os-product',
        variantId: 'os-variant',
        quantity: 'os-qty',
        lowStockThreshold: 'os-low',
      }[this.errors()[0]];
      document.getElementById(first)?.focus();
    }
  }

  protected back(): void {
    this.step.set('form');
  }

  protected confirm(): void {
    if (this.saveStatus() === 'saving') return;
    this.saveStatus.set('saving');
    this.stockApi
      .addOpeningStock(toOpeningStockRequest(this.model(), this.requestId))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saveStatus.set('idle');
          this.step.set('done');
          this.session.reloadWorkspace();
        },
        error: (error) => this.saveStatus.set(isAlreadyCounted(error) ? 'alreadyCounted' : 'failed'),
      });
  }

  /** "Add another item": same branch, empty item and quantities. */
  protected addAnother(): void {
    this.stockForm().reset({
      branchId: this.model().branchId,
      productId: '',
      variantId: '',
      quantity: 0,
      lowStockThreshold: 0,
    });
    this.tried.set(false);
    this.saveStatus.set('idle');
    this.step.set('form');
  }
}
