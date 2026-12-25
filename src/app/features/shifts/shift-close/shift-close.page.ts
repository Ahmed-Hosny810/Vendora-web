import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { LucideHistory, LucideLock, LucideLogOut, LucidePrinter } from '@lucide/angular';

import { AuthService } from '../../../core/services/identity/auth/auth.service';
import { AppSession } from '../../../core/session';
import { PosShell } from '../../../layouts/pos-layout/pos-shell';
import { LoadError } from '../../../shared/components/app';
import { VdButton } from '../../../shared/components/ui';
import { CashDiff } from '../components/cash-diff/cash-diff';
import { CloseShiftForm } from '../components/close-shift-form/close-shift-form';
import { ShiftReceipt } from '../components/shift-receipt/shift-receipt';
import { diffKind, formatCash, formatTime, shiftDiff } from '../shifts.models';

/**
 * Close shift (/pos/shift/close): count the drawer and close. The expected cash and the
 * difference show after that, with the printed shift receipt.
 */
@Component({
  selector: 'app-shift-close-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    LoadError,
    CashDiff,
    CloseShiftForm,
    ShiftReceipt,
    LucideHistory,
    LucideLock,
    LucideLogOut,
    LucidePrinter,
  ],
  templateUrl: './shift-close.page.html',
  styleUrl: './shift-close.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/shifts/<lang>.json (keys start with "shifts.").
  providers: [provideTranslocoScope('shifts')],
})
export class ShiftClosePage {
  protected readonly shell = inject(PosShell);
  protected readonly session = inject(AppSession);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly cash = formatCash;
  protected readonly time = formatTime;

  /** Counted − expected, once closed. */
  protected readonly diff = computed(() => {
    const shift = this.shell.closedShift();
    return (shift && shiftDiff(shift)) ?? 0;
  });
  protected readonly kind = computed(() => diffKind(this.diff()));

  constructor() {
    this.shell.reload();
  }

  /** Prints only the shift receipt (it has class vd-print). */
  protected print(): void {
    window.print();
  }

  protected signOut(): void {
    this.auth.logout().subscribe(() => void this.router.navigateByUrl('/sign-in'));
  }
}
