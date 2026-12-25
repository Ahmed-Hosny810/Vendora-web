import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { applyEach, form, FormField, required, submit, validate } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import {
  LucideCheck,
  LucideCircleExclamationPoint,
  LucidePlus,
  LucideSearch,
  LucideStore,
  LucideTrash2,
} from '@lucide/angular';
import { firstValueFrom, map } from 'rxjs';

import { StockBalancesService } from '../../../core/services/inventory/stock-balances/stock-balances.service';
import { StockTransfersService } from '../../../core/services/inventory/stock-transfers/stock-transfers.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { FormSection, LoadError, PageHead } from '../../../shared/components/app';
import { VdButton, VdIconButton } from '../../../shared/components/ui';
import { toStockItem } from '../../../shared/mappers/stock';
import { toCreateTransferRequest } from '../../../shared/mappers/transfer';
import { formatQty } from '../../../shared/utils/format';
import { searchText } from '../../../shared/utils/search-text';
import { StockItem } from '../../inventory/inventory.models';

/** How many matches the item search shows. */
const MATCHES = 8;

interface Line {
  item: StockItem;
  quantity: number;
}

/** What the source branch can send: on hand, without what is held for sales. */
const available = (item: StockItem) => item.onHand - item.reserved;

/**
 * New transfer (/transfers/new): from which branch, to which one, and what.
 * Items are picked from the source branch's own stock. Saving also asks for approval;
 * no stock moves until the goods are sent from the transfer's page.
 */
@Component({
  selector: 'app-transfer-new-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    FormField,
    VdButton,
    VdIconButton,
    PageHead,
    FormSection,
    LoadError,
    LucideCheck,
    LucideCircleExclamationPoint,
    LucidePlus,
    LucideSearch,
    LucideStore,
    LucideTrash2,
  ],
  templateUrl: './transfer-new.page.html',
  styleUrl: './transfer-new.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/transfers/<lang>.json (keys start with "transfers.").
  providers: [provideTranslocoScope('transfers')],
})
export class TransferNewPage {
  protected readonly session = inject(AppSession);
  private readonly stockApi = inject(StockBalancesService);
  private readonly api = inject(StockTransfersService);
  private readonly router = inject(Router);
  protected readonly qty = formatQty;
  protected readonly available = available;

  /** Moving goods needs two branches. */
  protected readonly needsBranches = computed(
    () => this.session.branchesLoaded() && this.session.branches().length < 2,
  );

  protected readonly model = signal({
    fromId: this.session.branchId() ?? '',
    toId: '',
    lines: [] as Line[],
  });
  protected readonly transferForm = form(this.model, (f) => {
    required(f.fromId);
    required(f.toId);
    validate(f.toId, ({ value, valueOf }) =>
      value() && value() === valueOf(f.fromId) ? { kind: 'same' } : null,
    );
    applyEach(f.lines, (line) => {
      validate(line.quantity, ({ value, valueOf }) => {
        const quantity = value();
        const item = valueOf(line.item);
        if (!(quantity > 0)) return { kind: 'min' };
        if (!item.allowFractions && !Number.isInteger(quantity)) return { kind: 'whole' };
        return quantity > available(item) ? { kind: 'tooMany' } : null;
      });
    });
  });

  /** The last branch the lines were picked from. */
  private pickedFrom = this.model().fromId;

  // ---------- Finding items at the source branch ----------
  /** On its own, so only a new source branch searches again, not every change to the form. */
  private readonly fromId = computed(() => this.model().fromId);
  protected readonly query = signal('');
  private readonly search = searchText(this.query);
  private readonly found = rxResource({
    params: () => {
      const branchId = this.fromId();
      return branchId ? { branchId, search: this.search() } : undefined;
    },
    stream: ({ params: { branchId, search } }) =>
      this.stockApi
        .search(1, MATCHES, { branchId, ...(search && { search }) })
        .pipe(map((page) => ({ items: page.items.map(toStockItem), total: page.totalCount }))),
  });
  protected readonly matches = computed(() => {
    if (!this.found.hasValue()) return null;
    const added = new Set(this.model().lines.map((line) => line.item.key));
    const { items, total } = this.found.value();
    return { items: items.filter((x) => !added.has(x.key)), more: total > items.length, total };
  });
  protected readonly findFailed = computed(() => !!this.found.error());

  protected readonly status = signal<'idle' | 'saving' | 'failed'>('idle');
  protected readonly saving = computed(() => this.status() === 'saving');
  protected readonly tried = signal(false);
  protected readonly noLines = computed(() => this.tried() && this.model().lines.length === 0);

  constructor() {
    inject(AppShell).setPage({ key: 'pages.newTransfer' }, [
      { key: 'nav.transfers', link: '/transfers' },
      { key: 'pages.newTransfer' },
    ]);

    // Start on the branch picked in the top bar (it may load after this page).
    effect(() => {
      const branchId = this.session.branchId();
      if (branchId && !untracked(this.model).fromId) {
        this.model.update((m) => ({ ...m, fromId: branchId }));
      }
    });

    // Another source branch has other stock, so the picked items no longer count.
    effect(() => {
      const fromId = this.fromId();
      if (fromId === this.pickedFrom) return;
      this.pickedFrom = fromId;
      this.model.update((m) => ({ ...m, lines: [] }));
    });
  }

  protected retryFind(): void {
    this.found.reload();
  }

  protected add(item: StockItem): void {
    // Starts at 1, or at all there is when that is less (0.5 kg).
    const quantity = Math.min(1, available(item));
    this.model.update((m) => ({ ...m, lines: [...m.lines, { item, quantity }] }));
  }

  protected remove(index: number): void {
    this.model.update((m) => ({ ...m, lines: m.lines.filter((_, i) => i !== index) }));
  }

  /** Key under transfers.new.errors, or null. */
  protected error(field: 'fromId' | 'toId'): string | null {
    const state = this.transferForm[field]();
    if (!state.touched() || state.valid()) return null;
    return state.errors()[0]?.kind === 'same' ? 'same' : field;
  }

  protected quantityError(index: number): string | null {
    const state = this.transferForm.lines[index]?.quantity();
    return state?.touched() ? (state.errors()[0]?.kind ?? null) : null;
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) return;
    this.tried.set(true);
    await submit(this.transferForm, async () => {
      if (this.model().lines.length === 0) return;
      this.status.set('saving');
      try {
        const id = await firstValueFrom(this.api.create(toCreateTransferRequest(this.model())));
        await this.askForApproval(id);
        await this.router.navigate(['/transfers', id]);
      } catch {
        this.status.set('failed');
      }
    });
  }

  /** The transfer is already saved: if this fails it stays a draft, and its page can submit it. */
  private async askForApproval(transferId: string): Promise<void> {
    try {
      const { rowVersion } = await firstValueFrom(this.api.getById(transferId));
      await firstValueFrom(this.api.request({ transferId, rowVersion }));
    } catch {
      // Shown as a draft on the transfer's page.
    }
  }
}
