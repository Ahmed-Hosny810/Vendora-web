import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { LucideHistory, LucideMonitor, LucideSearch } from '@lucide/angular';
import { map, switchMap } from 'rxjs';

import { LanguageService } from '../../../core/i18n';
import { CashierShiftsService } from '../../../core/services/sales/cashier-shifts/cashier-shifts.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { KpiCard, LoadError, PageHead, SkeletonRows } from '../../../shared/components/app';
import { VdButton } from '../../../shared/components/ui';
import { toShift } from '../../../shared/mappers/shift';
import { ShiftTable } from '../components/shift-table/shift-table';
import { injectShiftNames } from '../shift-names';
import { formatCash, periodStart, Shift, shiftDiff, ShiftPeriod } from '../shifts.models';

type StateFilter = 'all' | 'open' | 'closed' | 'short';

/**
 * Shift history (/shifts): every shift at the branch picked in the top bar,
 * for a period (by when they were opened). Owners and admins open one to close it for its cashier.
 */
@Component({
  selector: 'app-shift-history-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    PageHead,
    LoadError,
    SkeletonRows,
    KpiCard,
    ShiftTable,
    LucideHistory,
    LucideMonitor,
    LucideSearch,
  ],
  templateUrl: './shift-history.page.html',
  styleUrl: './shift-history.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/shifts/<lang>.json (keys start with "shifts.").
  providers: [provideTranslocoScope('shifts')],
})
export class ShiftHistoryPage {
  protected readonly session = inject(AppSession);
  protected readonly lang = inject(LanguageService).lang;
  protected readonly cash = formatCash;

  // ---------- Filters ----------
  protected readonly period = signal<ShiftPeriod>('week');
  protected readonly periods: ShiftPeriod[] = ['today', 'week', 'month'];
  protected readonly stateFilter = signal<StateFilter>('all');
  protected readonly states: StateFilter[] = ['all', 'open', 'closed', 'short'];

  private readonly api = inject(CashierShiftsService);
  private readonly loadNames = injectShiftNames();
  protected readonly data = rxResource({
    params: () => {
      const branchId = this.session.branchId();
      return branchId ? { branchId, period: this.period() } : undefined;
    },
    stream: ({ params: { branchId, period } }) =>
      this.api
        .list({ branchId, fromUtc: periodStart(period).toISOString() })
        .pipe(
          switchMap((list) =>
            this.loadNames(list).pipe(map((names) => list.map((dto) => toShift(dto, names)))),
          ),
        ),
  });
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() => {
    if (this.data.error()) return 'error';
    // No active branch: nothing to load, so an empty list.
    const noBranch = !this.session.branchId() && this.session.branchesLoaded();
    return this.data.hasValue() || noBranch ? 'ready' : 'loading';
  });
  /** Newest first. */
  protected readonly shifts = computed<Shift[]>(() =>
    this.data.hasValue() ? this.data.value() : [],
  );

  /** Cashier or terminal (on the loaded list). */
  protected readonly query = signal('');

  protected readonly visible = computed(() => {
    const q = this.query().trim().toLowerCase();
    const state = this.stateFilter();
    return this.shifts()
      .filter((s) => {
        if (state === 'open') return !s.closedAt;
        if (state === 'closed') return !!s.closedAt;
        if (state === 'short') return (shiftDiff(s) ?? 0) < 0;
        return true;
      })
      .filter(
        (s) => !q || [s.cashierName, s.terminalName].some((v) => v.toLowerCase().includes(q)),
      );
  });

  protected readonly kpis = computed(() => {
    const list = this.shifts();
    const diffs = list.map(shiftDiff).filter((d): d is number => d !== null);
    const short = diffs.filter((d) => d < 0);
    const over = diffs.filter((d) => d > 0);
    const total = (amounts: number[]) => Math.abs(amounts.reduce((sum, d) => sum + d, 0));
    return {
      count: list.length,
      open: list.filter((s) => !s.closedAt).length,
      shortCount: short.length,
      shortTotal: total(short),
      overCount: over.length,
      overTotal: total(over),
    };
  });

  constructor() {
    inject(AppShell).setTitle('shifts');
  }
}
