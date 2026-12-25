import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { LucideInfo, LucideLock, LucidePrinter } from '@lucide/angular';
import { forkJoin, map, switchMap } from 'rxjs';

import { LanguageService } from '../../../core/i18n';
import { CashierShiftsService } from '../../../core/services/sales/cashier-shifts/cashier-shifts.service';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { KpiCard, LoadError } from '../../../shared/components/app';
import { VdButton } from '../../../shared/components/ui';
import { toShift, toShiftTotals } from '../../../shared/mappers/shift';
import { formatDateTime } from '../../../shared/utils/format';
import { CashDiff } from '../components/cash-diff/cash-diff';
import { CloseShiftForm } from '../components/close-shift-form/close-shift-form';
import { ShiftReceipt } from '../components/shift-receipt/shift-receipt';
import { injectShiftNames } from '../shift-names';
import { diffKind, formatCash, formatDuration, formatSigned, shiftDiff } from '../shifts.models';

/**
 * One shift (/shifts/:id): sales, the cash drawer count and the difference, and the printed
 * summary once it's closed. An open one can be closed here, for a cashier who left without it.
 */
@Component({
  selector: 'app-shift-details-page',
  imports: [
    TranslocoDirective,
    VdButton,
    KpiCard,
    LoadError,
    CashDiff,
    CloseShiftForm,
    ShiftReceipt,
    LucideInfo,
    LucideLock,
    LucidePrinter,
  ],
  templateUrl: './shift-details.page.html',
  styleUrl: './shift-details.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideTranslocoScope('shifts')],
})
export class ShiftDetailsPage {
  protected readonly lang = inject(LanguageService).lang;
  protected readonly cash = formatCash;
  protected readonly signed = formatSigned;
  protected readonly dateTime = formatDateTime;
  /** From the URL: /shifts/<id>. */
  protected readonly shiftId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  private readonly shell = inject(AppShell);

  private readonly api = inject(CashierShiftsService);
  private readonly loadNames = injectShiftNames();

  protected readonly data = rxResource({
    stream: () =>
      forkJoin({
        shift: this.api
          .getById(this.shiftId)
          .pipe(
            switchMap((dto) => this.loadNames([dto]).pipe(map((names) => toShift(dto, names)))),
          ),
        totals: this.api.getSummary(this.shiftId).pipe(map(toShiftTotals)),
      }),
  });
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.hasValue() ? 'ready' : this.data.error() ? 'error' : 'loading',
  );
  protected readonly shift = computed(() =>
    this.data.hasValue() ? this.data.value().shift : null,
  );
  /** The "count the drawer" form is open. */
  protected readonly counting = signal(false);

  /** Counted − expected; null while the shift is open. */
  protected readonly diff = computed(() => {
    const s = this.shift();
    return s && shiftDiff(s);
  });
  protected readonly kind = computed(() => {
    const d = this.diff();
    return d === null ? null : diffKind(d);
  });
  /** "7h 40m" (closed), or how long it's been open. */
  protected readonly duration = computed(() => {
    const s = this.shift();
    return s ? formatDuration(s.openedAt, s.closedAt ?? new Date()) : '';
  });

  constructor() {
    this.shell.setPage({ key: 'pages.shift' }, [
      { key: 'nav.shifts', link: '/shifts' },
      { key: 'pages.shift' },
    ]);
  }

  /** The totals and the receipt come with the reload. */
  protected onClosed(): void {
    this.counting.set(false);
    this.data.reload();
  }

  protected print(): void {
    window.print();
  }
}
