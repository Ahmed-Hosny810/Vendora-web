import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  LucideChevronLeft,
  LucideChevronRight,
  LucideLock,
  LucidePackage,
  LucidePencil,
  LucidePlus,
  LucideSearch,
} from '@lucide/angular';
import { debounceTime, map } from 'rxjs';

import { ProductFilter } from '../../../core/models/catalog/product.dto';
import { ProductsService } from '../../../core/services/catalog/products/products.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { LoadError, PageHead, SkeletonRows } from '../../../shared/components/app';
import { VdButton } from '../../../shared/components/ui';
import { toProductListItem } from '../../../shared/mappers/product';
import { ProductThumb } from '../components/product-thumb/product-thumb';
import { ShelfTag } from '../components/shelf-tag/shelf-tag';
import { formatMoney, ProductListItem } from '../products.models';

type Filter = 'all' | 'tracked' | 'inactive';

const PAGE_SIZE = 20;

interface PageOfProducts {
  products: ProductListItem[];
  total: number;
  /** Position of the first row in the whole result, from 1. */
  first: number;
  /** A search or filter was on, so an empty page means "no match". */
  narrowed: boolean;
}

/** What each filter button asks the server for. */
const FILTERS: Record<Filter, ProductFilter> = {
  all: {},
  tracked: { trackInventory: true },
  inactive: { status: 'Inactive' },
};

/**
 * Products (/products): search by name, SKU or barcode, quick filters,
 * and a table. The server searches, filters and pages; this page shows one page of the result.
 * The Cost column is hidden from cashiers.
 */
@Component({
  selector: 'app-products-list-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    PageHead,
    LoadError,
    SkeletonRows,
    ProductThumb,
    ShelfTag,
    LucideChevronLeft,
    LucideChevronRight,
    LucideLock,
    LucidePackage,
    LucidePencil,
    LucidePlus,
    LucideSearch,
  ],
  templateUrl: './products-list.page.html',
  styleUrl: './products-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/products/<lang>.json (keys start with "products.").
  providers: [provideTranslocoScope('products')],
})
export class ProductsListPage {
  protected readonly session = inject(AppSession);
  protected readonly money = formatMoney;

  private readonly api = inject(ProductsService);

  protected readonly filters: Filter[] = ['all', 'tracked', 'inactive'];
  protected readonly filter = signal<Filter>('all');

  /** What is in the search box. */
  protected readonly query = signal('');
  /** The same text once typing pauses, so there is one request per word, not per letter. */
  private readonly search = toSignal(
    toObservable(this.query).pipe(
      debounceTime(300),
      map((text) => text.trim()),
    ),
    { initialValue: '' },
  );

  /** Goes back to page 1 whenever the search or the filter changes. */
  protected readonly pageNumber = linkedSignal({
    source: () => ({ search: this.search(), filter: this.filter() }),
    computation: () => 1,
  });

  /** Asks the server again whenever the page, search or filter changes. */
  private readonly data = rxResource({
    params: () => ({ page: this.pageNumber(), search: this.search(), filter: this.filter() }),
    stream: ({ params }) =>
      this.api
        .search(params.page, PAGE_SIZE, {
          ...FILTERS[params.filter],
          ...(params.search && { search: params.search }),
        })
        .pipe(
          map((page) => ({
            products: page.items.map(toProductListItem),
            total: page.totalCount,
            first: (page.pageNumber - 1) * page.pageSize + 1,
            narrowed: params.search !== '' || params.filter !== 'all',
          })),
        ),
  });

  /** The last page that arrived. It stays on screen while the next one loads. */
  private readonly shown = linkedSignal<PageOfProducts | undefined, PageOfProducts | undefined>({
    source: () => (this.data.hasValue() ? this.data.value() : undefined),
    computation: (page, previous) => page ?? previous?.value,
  });

  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.error() ? 'error' : this.shown() ? 'ready' : 'loading',
  );
  protected readonly refreshing = this.data.isLoading;
  protected readonly products = computed(() => this.shown()?.products ?? []);
  /** The business has no products at all (not just none that match). */
  protected readonly noProducts = computed(() => {
    const page = this.shown();
    return !!page && page.total === 0 && !page.narrowed;
  });

  /** "21–40 of 143", or null when everything fits on one page. */
  protected readonly range = computed(() => {
    const page = this.shown();
    if (!page || page.total <= PAGE_SIZE) return null;
    return { first: page.first, last: page.first + page.products.length - 1, total: page.total };
  });
  protected readonly lastPage = computed(() => Math.ceil((this.shown()?.total ?? 0) / PAGE_SIZE));

  constructor() {
    inject(AppShell).setPage({ key: 'nav.products' }, [{ key: 'nav.products' }]);
  }

  protected load(): void {
    this.data.reload();
  }
}
