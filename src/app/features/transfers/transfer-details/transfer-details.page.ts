import { Dialog } from '@angular/cdk/dialog';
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
import { ActivatedRoute } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import {
  LucideArrowRight,
  LucideCheck,
  LucideCircleExclamationPoint,
  LucideSend,
  LucideTruck,
} from '@lucide/angular';
import { firstValueFrom, map, Observable } from 'rxjs';

import { LanguageService } from '../../../core/i18n';
import { TransferStepRequest } from '../../../core/models/inventory/transfer.dto';
import { StockTransfersService } from '../../../core/services/inventory/stock-transfers/stock-transfers.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { LoadError } from '../../../shared/components/app';
import {
  ConfirmDialogData,
  ToastService,
  VdButton,
  VdConfirmDialog,
} from '../../../shared/components/ui';
import { toTransferDetails } from '../../../shared/mappers/transfer';
import { formatDateTime, formatQty } from '../../../shared/utils/format';
import { StepLine } from '../../inventory/components/step-line/step-line';
import { injectBranchNames } from '../branch-names';
import { TransferStatusBadge } from '../components/transfer-status/transfer-status';
import { isNotEnoughStock, isTransferChanged } from '../transfer-errors';
import {
  isBeforeSending,
  isOnTheWay,
  TransferItem,
  TransferStatus,
} from '../transfers.models';

type Step = 'request' | 'approve' | 'dispatch' | 'receive' | 'cancel';

/** The step the tracker highlights: Requested, Approved, Sent, Received. */
const CURRENT_STEP: Record<TransferStatus, number> = {
  draft: 1,
  requested: 2,
  approved: 3,
  sent: 4,
  partly: 4,
  received: 5,
  cancelled: 0,
};

/**
 * One transfer (/transfers/:id): where it is, what is in it, and only the next step:
 * submit → approve (owner, admin) → send → receive. The source branch's stock goes down when the
 * goods are sent; the destination's goes up by what is received, which can be done in parts.
 */
@Component({
  selector: 'app-transfer-details-page',
  imports: [
    TranslocoDirective,
    VdButton,
    LoadError,
    StepLine,
    TransferStatusBadge,
    LucideArrowRight,
    LucideCheck,
    LucideCircleExclamationPoint,
    LucideSend,
    LucideTruck,
  ],
  templateUrl: './transfer-details.page.html',
  styleUrl: './transfer-details.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/transfers/<lang>.json (keys start with "transfers.").
  providers: [provideTranslocoScope('transfers')],
})
export class TransferDetailsPage {
  private readonly api = inject(StockTransfersService);
  private readonly dialog = inject(Dialog);
  private readonly injector = inject(Injector);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  protected readonly session = inject(AppSession);
  protected readonly lang = inject(LanguageService).lang;
  protected readonly branchName = injectBranchNames();
  protected readonly qty = formatQty;
  protected readonly dateTime = formatDateTime;

  private readonly transferId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  private readonly data = rxResource({
    stream: () => this.api.getById(this.transferId).pipe(map(toTransferDetails)),
  });
  protected readonly transfer = computed(() => (this.data.hasValue() ? this.data.value() : null));
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.hasValue() ? 'ready' : this.data.error() ? 'error' : 'loading',
  );

  protected readonly before = computed(() => isBeforeSending(this.transfer()?.status ?? 'draft'));
  protected readonly onTheWay = computed(() => isOnTheWay(this.transfer()?.status ?? 'draft'));
  protected readonly current = computed(() => CURRENT_STEP[this.transfer()?.status ?? 'draft']);

  /** The step on its way to the server, and why the last one failed. */
  protected readonly running = signal<Step | null>(null);
  protected readonly problem = signal<'notEnough' | 'changed' | 'failed' | null>(null);

  // ---------- Receiving ----------
  /** What arrived, per item. Starts with everything still missing. */
  protected readonly arrived = linkedSignal<Record<string, number>>(() =>
    Object.fromEntries((this.transfer()?.items ?? []).map((x) => [x.id, x.remaining])),
  );
  protected readonly nothingArrived = computed(() =>
    Object.values(this.arrived()).every((quantity) => quantity === 0),
  );
  protected readonly canReceive = computed(
    () =>
      !this.nothingArrived() && !this.transfer()?.items.some((x) => this.arrivedError(x) !== null),
  );
  /** The last receipt: pressing Receive again without a change sends the same key. */
  private lastSent = { value: '', key: '' };

  constructor() {
    inject(AppShell).setPage({ key: 'pages.transfer' }, [
      { key: 'nav.transfers', link: '/transfers' },
      { key: 'pages.transfer' },
    ]);
  }

  protected load(): void {
    this.data.reload();
  }

  /** The source branch can't send this much now. */
  protected isShort(item: TransferItem): boolean {
    return this.before() && item.available < item.quantity;
  }

  protected setArrived(item: TransferItem, value: string): void {
    // An empty box is not a number, so it shows an error instead of counting as 0.
    const quantity = value.trim() === '' ? NaN : Number(value);
    this.arrived.update((all) => ({ ...all, [item.id]: quantity }));
  }

  /** Key under transfers.details.errors, or null. */
  protected arrivedError(item: TransferItem): 'range' | 'whole' | null {
    const quantity = this.arrived()[item.id];
    if (!(quantity >= 0 && quantity <= item.remaining)) return 'range';
    return !item.allowFractions && !Number.isInteger(quantity) ? 'whole' : null;
  }

  protected submit(): void {
    void this.run('request', (step) => this.api.request(step));
  }

  protected approve(): void {
    void this.run('approve', (step) => this.api.approve(step));
  }

  protected send(): void {
    this.confirm('send', false, () => this.run('dispatch', (step) => this.api.dispatch(step)));
  }

  protected cancel(): void {
    this.confirm('cancel', true, () => this.run('cancel', (step) => this.api.cancel(step)));
  }

  protected receive(event: Event): void {
    event.preventDefault();
    if (!this.canReceive()) return;
    const items = Object.entries(this.arrived())
      .filter(([, quantity]) => quantity > 0)
      .map(([transferItemId, quantity]) => ({ transferItemId, quantity }));

    // The version is part of it: after another receipt, the same numbers are a new receipt.
    const value = JSON.stringify([this.transfer()?.rowVersion, items]);
    if (this.lastSent.value !== value) this.lastSent = { value, key: crypto.randomUUID() };
    const idempotencyKey = this.lastSent.key;
    void this.run('receive', (step) => this.api.receive({ ...step, idempotencyKey, items }));
  }

  /** Runs one step on the version on screen, then shows the transfer as it is now. */
  private async run(
    name: Step,
    call: (step: TransferStepRequest) => Observable<string>,
  ): Promise<void> {
    const transfer = this.transfer();
    if (!transfer || this.running()) return;
    this.running.set(name);
    this.problem.set(null);
    try {
      await firstValueFrom(call({ transferId: transfer.id, rowVersion: transfer.rowVersion }));
      this.toast.success(this.transloco.translate('transfers.details.done.' + name));
      this.load();
    } catch (error) {
      const changed = isTransferChanged(error);
      this.problem.set(isNotEnoughStock(error) ? 'notEnough' : changed ? 'changed' : 'failed');
      // Also after "not enough": the available numbers on screen are old.
      if (this.problem() !== 'failed') this.load();
    } finally {
      this.running.set(null);
    }
  }

  private confirm(key: 'send' | 'cancel', danger: boolean, action: () => void): void {
    const transfer = this.transfer();
    if (!transfer) return;
    const t = (name: string) =>
      this.transloco.translate(`transfers.details.${key}${name}`, {
        from: this.branchName()(transfer.fromBranchId),
      });
    this.dialog
      .open<boolean, ConfirmDialogData>(VdConfirmDialog, {
        injector: this.injector,
        data: {
          title: t('Title'),
          message: t('Text'),
          confirmText: t(''),
          cancelText: this.transloco.translate('transfers.details.back'),
          danger,
        },
      })
      .closed.subscribe((yes) => {
        if (yes) action();
      });
  }
}
