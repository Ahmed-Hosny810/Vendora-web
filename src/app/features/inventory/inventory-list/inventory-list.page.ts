import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import {
  LucideHistory,
  LucidePackage,
  LucidePackagePlus,
  LucideSearch,
  LucideSlidersHorizontal,
} from '@lucide/angular';
import { map } from 'rxjs';

import { LanguageService } from '../../../core/i18n';
import { StockFilter } from '../../../core/models/inventory/stock.dto';
import { StockBalancesService } from '../../../core/services/inventory/stock-balances/stock-balances.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { KpiCard, LoadError, PageHead, Pager, SkeletonRows } from '../../../shared/components/app';
import { injectDrawer, ToastService, VdButton } from '../../../shared/components/ui';
import { toStockItem } from '../../../shared/mappers/stock';
import { formatDateTime, formatQty } from '../../../shared/utils/format';
import { searchText } from '../../../shared/utils/search-text';
import { AdjustDrawer, AdjustDrawerData } from '../components/adjust-drawer/adjust-drawer';
import { StockItem, stockLevel } from '../inventory.models';

type Filter = 'all' | 'low' | 'out';

const PAGE_SIZE = 20;

/** What each filter button asks the server for. */
const FILTERS: Record<Filter, StockFilter> = {
  all: {},
  low: { level: 'Low' },
  out: { level: 'Out' },
};

interface PageOfStock {
  branchId: string;
  items: StockItem[];
  total: number;
  pageNumber: number;
  /** A search or filter was on, so an empty page means "no match". */
  narrowed: boolean;
}

/**
 * Inventory (/inventory): what's on hand at the branch picked in the top bar.
 * The server searches, filters, counts and pages.
 * Low and out-of-stock items are counted on top and can be filtered. Each row
 * opens the adjust drawer (received, damaged, recount…), for owners and admins.
 */
@Component({
  selector: 'app-inventory-list-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    PageHead,
    Pager,
    LoadError,
    SkeletonRows,
    KpiCard,
    LucidePackage,
    LucidePackagePlus,
    LucideSearch,
    LucideHistory,
    LucideSlidersHorizontal,
  ],
  templateUrl: './inventory-list.page.html',
  styleUrl: './inventory-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/inventory/<lang>.json (keys start with "inventory.").
  providers: [provideTranslocoScope('inventory')],
})
export class InventoryListPage {
  private readonly injector = inject(Injector);
  private readonly openDrawer = injectDrawer();
  protected readonly session = inject(AppSession);
  protected readonly lang = inject(LanguageService).lang;
  protected readonly qty = formatQty;
  protected readonly dateTime = formatDateTime;
  protected readonly level = stockLevel;

  private readonly api = inject(StockBalancesService);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);

  /** Adjusted last: its row flashes once. */
  protected readonly newKey = signal<string | null>(null);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly filters: Filter[] = ['all', 'low', 'out'];
  protected readonly filter = signal<Filter>('all');
  protected readonly query = signal('');
  private readonly search = searchText(this.query);

  /** Goes back to page 1 whenever the branch, the search or the filter changes. */
  protected readonly pageNumber = linkedSignal({
    source: () => ({
      branchId: this.session.branchId(),
      search: this.search(),
      filter: this.filter(),
    }),
    computation: () => 1,
  });

  /** One page of items at the branch. Waits (undefined) until there is a branch. */
  private readonly data = rxResource({
    params: () => {
      const branchId = this.session.branchId();
      return branchId
        ? { branchId, page: this.pageNumber(), search: this.search(), filter: this.filter() }
        : undefined;
    },
    stream: ({ params }) =>
      this.api
        .search(params.page, PAGE_SIZE, {
          branchId: params.branchId,
          ...FILTERS[params.filter],
          ...(params.search && { search: params.search }),
        })
        .pipe(
          map(
            (page): PageOfStock => ({
              branchId: params.branchId,
              items: page.items.map(toStockItem),
              total: page.totalCount,
              pageNumber: page.pageNumber,
              narrowed: params.search !== '' || params.filter !== 'all',
            }),
          ),
        ),
  });

  /** The last page that arrived. It stays while the next one loads, unless the branch changed. */
  protected readonly shown = linkedSignal<
    { branchId: string | null; page: PageOfStock | undefined },
    PageOfStock | undefined
  >({
    source: () => ({
      branchId: this.session.branchId(),
      page: this.data.hasValue() ? this.data.value() : undefined,
    }),
    computation: ({ branchId, page }, previous) =>
      page ?? (previous?.value?.branchId === branchId ? previous?.value : undefined),
  });

  protected readonly status = computed<'loading' | 'ready' | 'error' | 'noBranch'>(() => {
    if (!this.session.branchId()) return this.session.branchesLoaded() ? 'noBranch' : 'loading';
    return this.data.error() ? 'error' : this.shown() ? 'ready' : 'loading';
  });
  protected readonly refreshing = this.data.isLoading;
  protected readonly items = computed(() => this.shown()?.items ?? []);
  /** Nothing was counted at this branch yet (not just nothing that matches). */
  protected readonly nothingCounted = computed(() => {
    const page = this.shown();
    return !!page && page.total === 0 && !page.narrowed;
  });

  /** The branch's totals. The page works without them, so a failure only hides them. */
  private readonly summary = rxResource({
    params: () => this.session.branchId() ?? undefined,
    stream: ({ params }) => this.api.summary(params),
  });
  protected readonly counts = computed(() => {
    if (!this.summary.hasValue()) return null;
    const { totalCount, lowCount, outCount } = this.summary.value();
    return { all: totalCount, low: lowCount, out: outCount };
  });

  constructor() {
    inject(AppShell).setPage({ key: 'nav.inventory' }, [{ key: 'nav.inventory' }]);
  }

  protected load(): void {
    this.data.reload();
    this.summary.reload();
  }

  protected adjust(item: StockItem): void {
    this.openDrawer<boolean, AdjustDrawerData, AdjustDrawer>(AdjustDrawer, {
      data: { item, branchName: this.session.branch()?.name ?? '' },
      injector: this.injector,
    }).closed.subscribe((saved) => {
      // Also when nothing was saved: the drawer may have said that the stock changed.
      this.load();
      if (!saved) return;
      this.newKey.set(item.key);
      this.toast.success(this.transloco.translate('inventory.adjust.saved'));
    });
  }
}
