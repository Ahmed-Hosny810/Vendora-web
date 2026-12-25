import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, FormField, required, submit, validate } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { LucideArchive, LucideArrowRight, LucideCircleExclamationPoint } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import { PosTerminalsService } from '../../../core/services/branch/pos-terminals/pos-terminals.service';
import { CashierShiftsService } from '../../../core/services/sales/cashier-shifts/cashier-shifts.service';
import { AppSession } from '../../../core/session';
import { PosShell } from '../../../layouts/pos-layout/pos-shell';
import { LoadError } from '../../../shared/components/app';
import { VdButton } from '../../../shared/components/ui';
import { initials } from '../../../shared/utils/format';
import { CashDrawerArt } from '../components/cash-drawer-art/cash-drawer-art';
import { openShiftError } from '../shift-errors';
import {
  formatCash,
  formatTime,
  isCashAmount,
  OpenShiftError,
  OpenShiftForm,
} from '../shifts.models';

/**
 * Open shift (/pos/shift/open): pick the branch and terminal, count the
 * opening cash, open the drawer. If this cashier already has a shift open,
 * the page offers to continue it instead (only one at a time).
 */
@Component({
  selector: 'app-shift-open-page',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    TranslocoDirective,
    FormField,
    VdButton,
    LoadError,
    CashDrawerArt,
    LucideArchive,
    LucideArrowRight,
    LucideCircleExclamationPoint,
  ],
  templateUrl: './shift-open.page.html',
  styleUrl: './shift-open.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/shifts/<lang>.json (keys start with "shifts.").
  providers: [provideTranslocoScope('shifts')],
})
export class ShiftOpenPage {
  protected readonly session = inject(AppSession);
  private readonly shell = inject(PosShell);
  private readonly api = inject(CashierShiftsService);
  private readonly terminalsApi = inject(PosTerminalsService);
  private readonly router = inject(Router);
  protected readonly cash = formatCash;
  protected readonly time = formatTime;

  protected readonly status = this.shell.status;
  /** My shift that is still open (shows "Pick up where you left off"). */
  protected readonly openShift = this.shell.openShift;
  protected readonly openStatus = signal<'idle' | 'opening' | OpenShiftError>('idle');
  protected readonly opening = computed(() => this.openStatus() === 'opening');

  protected readonly model = signal<OpenShiftForm>({
    branchId: this.session.branchId() ?? '',
    terminalId: '',
    openingCash: 0,
  });

  protected readonly shiftForm = form(this.model, (f) => {
    required(f.branchId);
    required(f.terminalId);
    validate(f.openingCash, ({ value }) => (isCashAmount(value()) ? null : { kind: 'amount' }));
  });

  private readonly branchId = computed(() => this.model().branchId);
  protected readonly terminalsData = rxResource({
    params: () => this.branchId() || undefined,
    stream: ({ params: branchId }) => this.terminalsApi.listByBranch(branchId),
  });
  /** The chosen branch's terminals that can be used. */
  protected readonly terminals = computed(() =>
    this.terminalsData.hasValue()
      ? this.terminalsData.value().filter((x) => x.status === 'Active')
      : [],
  );

  /** The chosen terminal's name ("Main Counter"). */
  protected readonly terminalLabel = computed(
    () => this.terminals().find((x) => x.id === this.model().terminalId)?.name ?? '',
  );

  /** "YS" */
  protected readonly initials = computed(() => initials(this.session.user()?.name ?? ''));

  /** Field errors to show: touched and invalid, or refused by the server. */
  protected readonly errors = computed(() => {
    const shown = (key: keyof OpenShiftForm) => {
      const field = this.shiftForm[key]();
      return field.touched() && field.invalid();
    };
    return {
      branchId: shown('branchId'),
      terminalId: shown('terminalId') || this.openStatus() === 'terminalBusy',
      openingCash: shown('openingCash'),
    };
  });

  /** The register's screen: "00.00" until the drawer opens. */
  protected readonly drawerAmount = computed(() => {
    const shift = this.openShift();
    if (shift) return formatCash(shift.openingCash);
    if (this.opening()) return formatCash(this.model().openingCash ?? 0);
    return '00.00';
  });

  constructor() {
    this.load();

    // Start on the branch picked for this device (it may load after this page).
    effect(() => {
      const branchId = this.session.branchId();
      if (branchId && !untracked(this.model).branchId) {
        this.model.update((m) => ({ ...m, branchId }));
      }
    });

    // A new branch: keep the terminal only if it's there; pick it if it's the only one.
    effect(() => {
      const list = this.terminals();
      const current = untracked(this.model).terminalId;
      if (list.some((x) => x.id === current)) return;
      const next = list.length === 1 ? list[0].id : '';
      if (next !== current) this.model.update((m) => ({ ...m, terminalId: next }));
    });

    // Changing the form clears the last error.
    effect(() => {
      this.model();
      this.openStatus.update((status) => (status === 'opening' ? status : 'idle'));
    });

    // The POS bar shows the picked terminal until the shift is open.
    effect(() => this.shell.pickedTerminal.set(this.terminalLabel() || null));
  }

  protected load(): void {
    this.shell.reload();
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.opening()) return;
    await submit(this.shiftForm, async () => {
      const { branchId, terminalId, openingCash } = this.model();
      this.openStatus.set('opening');
      try {
        await firstValueFrom(
          this.api.open({ branchId, terminalId, openingCash: openingCash ?? 0 }),
        );
        this.shell.reload();
        await this.router.navigateByUrl('/pos');
      } catch (error) {
        const reason = openShiftError(error);
        this.openStatus.set(reason);
        if (reason === 'alreadyOpen') this.shell.reload(); // offers to continue it
        if (reason === 'terminalGone') this.terminalsData.reload();
      }
    });
    const first = (['branchId', 'terminalId', 'openingCash'] as const).find(
      (k) => this.errors()[k],
    );
    if (first) document.getElementById(`so-${first}`)?.focus();
  }
}
