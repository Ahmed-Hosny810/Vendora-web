import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { LucideArrowRight, LucidePlus, LucideTruck } from '@lucide/angular';
import { map } from 'rxjs';

import { LanguageService } from '../../../core/i18n';
import { StockTransfersService } from '../../../core/services/inventory/stock-transfers/stock-transfers.service';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { LoadError, PageHead, Pager, SkeletonRows } from '../../../shared/components/app';
import { VdButton } from '../../../shared/components/ui';
import { toTransfer, toTransferStatusDto } from '../../../shared/mappers/transfer';
import { formatDateTime } from '../../../shared/utils/format';
import { injectBranchNames } from '../branch-names';
import { TransferStatusBadge } from '../components/transfer-status/transfer-status';
import { Transfer, TransferStatus } from '../transfers.models';

type Filter = 'all' | TransferStatus;

const PAGE_SIZE = 20;

/** Transfers (/transfers): goods moving between branches, newest first. */
@Component({
  selector: 'app-transfers-list-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    PageHead,
    Pager,
    LoadError,
    SkeletonRows,
    TransferStatusBadge,
    LucideArrowRight,
    LucidePlus,
    LucideTruck,
  ],
  templateUrl: './transfers-list.page.html',
  styleUrl: './transfers-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/transfers/<lang>.json (keys start with "transfers.").
  providers: [provideTranslocoScope('transfers')],
})
export class TransfersListPage {
  private readonly api = inject(StockTransfersService);
  protected readonly lang = inject(LanguageService).lang;
  protected readonly dateTime = formatDateTime;
  protected readonly branchName = injectBranchNames();

  protected readonly pageSize = PAGE_SIZE;
  protected readonly filters: Filter[] = [
    'all',
    'requested',
    'approved',
    'sent',
    'partly',
    'received',
  ];
  protected readonly filter = signal<Filter>('all');
  /** Goes back to page 1 whenever the filter changes. */
  protected readonly pageNumber = linkedSignal({ source: this.filter, computation: () => 1 });

  private readonly data = rxResource({
    params: () => ({ filter: this.filter(), page: this.pageNumber() }),
    stream: ({ params: { filter, page } }) =>
      this.api
        .search(page, PAGE_SIZE, filter === 'all' ? {} : { status: toTransferStatusDto(filter) })
        .pipe(map((result) => ({ ...result, items: result.items.map(toTransfer), filter }))),
  });

  /** The last page that arrived. It stays on screen while the next one loads. */
  protected readonly shown = linkedSignal<
    { items: Transfer[]; pageNumber: number; totalCount: number; filter: Filter } | undefined,
    { items: Transfer[]; pageNumber: number; totalCount: number; filter: Filter } | undefined
  >({
    source: () => (this.data.hasValue() ? this.data.value() : undefined),
    computation: (page, previous) => page ?? previous?.value,
  });
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.error() ? 'error' : this.shown() ? 'ready' : 'loading',
  );
  protected readonly refreshing = this.data.isLoading;
  /** There are no transfers at all (not just none that match). */
  protected readonly nothingYet = computed(() => {
    const page = this.shown();
    return !!page && page.totalCount === 0 && page.filter === 'all';
  });

  constructor() {
    inject(AppShell).setPage({ key: 'nav.transfers' }, [{ key: 'nav.transfers' }]);
  }

  protected load(): void {
    this.data.reload();
  }
}
