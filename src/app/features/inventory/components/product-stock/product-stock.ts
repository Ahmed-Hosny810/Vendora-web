import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideHistory, LucidePackage, LucidePackagePlus, LucidePencil } from '@lucide/angular';
import { catchError, forkJoin, map, of } from 'rxjs';

import { ROLES } from '../../../../core/models';
import { BranchesService } from '../../../../core/services/branch/branches/branches.service';
import { StockBalancesService } from '../../../../core/services/inventory/stock-balances/stock-balances.service';
import { AppSession } from '../../../../core/session';
import { LoadError, SkeletonRows } from '../../../../shared/components/app';
import { injectDrawer, ToastService, VdButton } from '../../../../shared/components/ui';
import { toStockItem } from '../../../../shared/mappers/stock';
import { fetchAllPages, MAX_PAGE_SIZE } from '../../../../shared/utils/fetch-all-pages';
import { formatQty } from '../../../../shared/utils/format';
import { StockItem, stockLevel } from '../../inventory.models';
import { ThresholdDrawer, ThresholdDrawerData } from '../threshold-drawer/threshold-drawer';

interface BranchStock extends StockItem {
  branchName: string;
  branchActive: boolean;
}

/**
 * Where one product is: its stock at every branch that counted it, one row per variant.
 * Each row can change its low-stock level or open its history.
 */
@Component({
  selector: 'app-product-stock',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    LoadError,
    SkeletonRows,
    LucideHistory,
    LucidePackage,
    LucidePackagePlus,
    LucidePencil,
  ],
  templateUrl: './product-stock.html',
  styleUrl: './product-stock.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/inventory/<lang>.json, also when shown inside another feature's page.
  providers: [provideTranslocoScope('inventory')],
})
export class ProductStock {
  readonly productId = input.required<string>();

  private readonly stockApi = inject(StockBalancesService);
  private readonly branchesApi = inject(BranchesService);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly injector = inject(Injector);
  private readonly openDrawer = injectDrawer();
  protected readonly session = inject(AppSession);
  protected readonly qty = formatQty;
  protected readonly level = stockLevel;

  private readonly data = rxResource({
    params: () => this.productId(),
    stream: ({ params: productId }) =>
      forkJoin({
        stock: fetchAllPages((page) => this.stockApi.search(page, MAX_PAGE_SIZE, { productId })),
        // Not from the session, which only knows active branches. Without names the stock still shows.
        branches: this.branchesApi.list().pipe(catchError(() => of([]))),
      }).pipe(
        map(({ stock, branches }) =>
          stock
            .map((dto): BranchStock => {
              const branch = branches.find((b) => b.id === dto.branchId);
              return {
                ...toStockItem(dto),
                branchName: branch?.nameEn ?? '—',
                branchActive: branch?.status === 'Active',
              };
            })
            .sort(
              (a, b) =>
                a.branchName.localeCompare(b.branchName) ||
                a.variantName.localeCompare(b.variantName),
            ),
        ),
      ),
  });

  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.hasValue() ? 'ready' : this.data.error() ? 'error' : 'loading',
  );
  protected readonly rows = computed(() => (this.data.hasValue() ? this.data.value() : []));
  protected readonly hasVariants = computed(() => this.rows().some((x) => x.variantId));
  /** The same roles as the backend's ManageThresholds policy. */
  protected readonly canEditLevel = computed(
    () => this.session.isManager() || this.session.role() === ROLES.inventoryStaff,
  );

  /** Edited last: its row flashes once. */
  protected readonly newKey = signal<string | null>(null);

  protected load(): void {
    this.data.reload();
  }

  /** "Nasr City · Small", to tell the row's buttons apart. */
  protected label(row: BranchStock): string {
    return row.branchName + (row.variantName ? ' · ' + row.variantName : '');
  }

  protected editLevel(row: BranchStock): void {
    this.newKey.set(null);
    this.openDrawer<boolean, ThresholdDrawerData, ThresholdDrawer>(ThresholdDrawer, {
      data: { item: row, branchName: row.branchName },
      injector: this.injector,
    }).closed.subscribe((saved) => {
      // Also when nothing was saved: the drawer may have found newer stock.
      this.load();
      if (!saved) return;
      this.newKey.set(row.key);
      this.toast.success(this.transloco.translate('inventory.threshold.saved'));
    });
  }
}
