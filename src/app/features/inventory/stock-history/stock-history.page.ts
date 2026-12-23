import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  Injector,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideHistory, LucideSlidersHorizontal } from '@lucide/angular';
import { finalize, forkJoin, map } from 'rxjs';

import { LanguageService } from '../../../core/i18n';
import { StockBalancesService } from '../../../core/services/inventory/stock-balances/stock-balances.service';
import { StockMovementsService } from '../../../core/services/inventory/stock-movements/stock-movements.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { KpiCard, LoadError, SkeletonRows } from '../../../shared/components/app';
import { injectDrawer, ToastService, VdButton } from '../../../shared/components/ui';
import { toMovementType, toStockItem, toStockMovement } from '../../../shared/mappers/stock';
import { formatDateTime, formatQty } from '../../../shared/utils/format';
import { Page } from '../../../shared/utils/unwrap';
import { AdjustDrawer, AdjustDrawerData } from '../components/adjust-drawer/adjust-drawer';
import {
  MOVEMENT_KINDS,
  MovementKind,
  StockItem,
  stockLevel,
  StockMovement,
} from '../inventory.models';

const PAGE_SIZE = 50;

interface History {
  branchId: string;
  kind: 'all' | MovementKind;
  /** null = never counted at this branch. */
  item: StockItem | null;
  latest: Page<StockMovement[]>;
}

/**
 * One item's stock history at the branch picked in the top bar
 * (/inventory/:productId/history, ?variant=<id> for a variant):
 * every sale, return, adjustment and the opening count, newest first,
 * with the count after each one.
 */
@Component({
  selector: 'app-stock-history-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    KpiCard,
    LoadError,
    SkeletonRows,
    LucideHistory,
    LucideSlidersHorizontal,
  ],
  templateUrl: './stock-history.page.html',
  styleUrl: './stock-history.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/inventory/<lang>.json (keys start with "inventory.").
  providers: [provideTranslocoScope('inventory')],
})
export class StockHistoryPage {
  protected readonly session = inject(AppSession);
  protected readonly lang = inject(LanguageService).lang;
  protected readonly qty = formatQty;
  protected readonly dateTime = formatDateTime;
  protected readonly level = stockLevel;
  protected readonly kinds = MOVEMENT_KINDS;
  private readonly route = inject(ActivatedRoute).snapshot;
  /** From the URL: /inventory/<productId>/history?variant=<variantId>. */
  protected readonly productId = this.route.paramMap.get('productId') ?? '';
  protected readonly variantId = this.route.queryParamMap.get('variant');
  private readonly injector = inject(Injector);
  private readonly openDrawer = injectDrawer();

  private readonly stockApi = inject(StockBalancesService);
  private readonly movementsApi = inject(StockMovementsService);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);

  /** The server filters, so "Show older" finds older changes of this kind too. */
  protected readonly kind = signal<'all' | MovementKind>('all');

  /** The item and its latest changes, loaded together for the branch and kind. */
  private readonly data = rxResource({
    params: () => {
      const branchId = this.session.branchId();
      return branchId ? { branchId, kind: this.kind() } : undefined;
    },
    stream: ({ params }) =>
      forkJoin({
        stock: this.stockApi.search(1, PAGE_SIZE, {
          branchId: params.branchId,
          productId: this.productId,
          ...(this.variantId && { productVariantId: this.variantId }),
        }),
        latest: this.movements$(params, 1),
      }).pipe(
        map(({ stock, latest }): History => {
          const dto = stock.items.find((x) => x.productVariantId === this.variantId);
          return { ...params, item: dto ? toStockItem(dto) : null, latest };
        }),
      ),
  });

  /** What arrived last. It stays while a refresh or a filter loads, unless the branch changed. */
  private readonly shown = linkedSignal<
    { branchId: string | null; history: History | undefined },
    History | undefined
  >({
    source: () => ({
      branchId: this.session.branchId(),
      history: this.data.hasValue() ? this.data.value() : undefined,
    }),
    computation: ({ branchId, history }, previous) =>
      history ?? (previous?.value?.branchId === branchId ? previous?.value : undefined),
  });

  protected readonly status = computed<'loading' | 'ready' | 'error' | 'notCounted'>(() => {
    if (!this.session.branchId()) return this.session.branchesLoaded() ? 'notCounted' : 'loading';
    if (this.data.error()) return 'error';
    const shown = this.shown();
    return !shown ? 'loading' : shown.item ? 'ready' : 'notCounted';
  });
  protected readonly item = computed(() => this.shown()?.item ?? null);

  /** Pages added by "Show older". A new first page starts over. */
  private readonly older = linkedSignal<History | undefined, Page<StockMovement[]>[]>({
    source: this.shown,
    computation: () => [],
  });
  private readonly pages = computed(() => {
    const latest = this.shown()?.latest;
    return latest ? [latest, ...this.older()] : [];
  });
  /** Newest first. A sale made in between can push a row onto the next page too: shown once. */
  protected readonly movements = computed(() => {
    const byId = new Map(this.pages().flatMap((page) => page.items.map((m) => [m.id, m])));
    return [...byId.values()];
  });
  protected readonly hasMore = computed(() => {
    const last = this.pages().at(-1);
    return !!last && last.pageNumber * last.pageSize < last.totalCount;
  });
  protected readonly loadingMore = signal(false);

  /** Added and removed across the loaded list. */
  protected readonly totals = computed(() => {
    const list = this.movements();
    return {
      added: list.filter((m) => m.change > 0).reduce((s, m) => s + m.change, 0),
      removed: Math.abs(list.filter((m) => m.change < 0).reduce((s, m) => s + m.change, 0)),
    };
  });

  constructor() {
    inject(AppShell).setPage({ key: 'pages.stockHistory' }, [
      { key: 'nav.inventory', link: '/inventory' },
      { key: 'pages.stockHistory' },
    ]);
  }

  private movements$(of: { branchId: string; kind: 'all' | MovementKind }, page: number) {
    return this.movementsApi
      .search(page, PAGE_SIZE, {
        branchId: of.branchId,
        productId: this.productId,
        ...(this.variantId && { productVariantId: this.variantId }),
        ...(of.kind !== 'all' && { movementType: toMovementType(of.kind) }),
      })
      .pipe(map((result) => ({ ...result, items: result.items.map(toStockMovement) })));
  }

  protected load(): void {
    this.data.reload();
  }

  protected loadMore(): void {
    const shown = this.shown();
    if (!shown || this.loadingMore()) return;
    this.loadingMore.set(true);
    this.movements$(shown, this.pages().length + 1)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingMore.set(false)),
      )
      .subscribe({
        next: (page) => {
          // The branch or filter may have changed while it loaded.
          if (this.shown() === shown) this.older.update((pages) => [...pages, page]);
        },
        error: () => this.toast.error(this.transloco.translate('inventory.history.errorTitle')),
      });
  }

  protected adjust(): void {
    const item = this.item();
    if (!item) return;
    this.openDrawer<boolean, AdjustDrawerData, AdjustDrawer>(AdjustDrawer, {
      data: { item, branchName: this.session.branch()?.name ?? '' },
      injector: this.injector,
    }).closed.subscribe((saved) => {
      // Also when nothing was saved: the drawer may have said that the stock changed.
      this.load();
      if (saved) this.toast.success(this.transloco.translate('inventory.adjust.saved'));
    });
  }

  /** +12 / −3, with a real minus sign. */
  protected signed(n: number): string {
    return (n > 0 ? '+' : n < 0 ? '−' : '') + formatQty(Math.abs(n));
  }
}
