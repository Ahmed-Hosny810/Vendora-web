import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import {
  diffKind,
  formatCash,
  formatDayTime,
  formatSigned,
  Shift,
  shiftDiff,
  ShiftTotals,
} from '../../shifts.models';

/** The printed shift summary (Z report) with a "CLOSED" stamp. It prints in on arrival. */
@Component({
  selector: 'app-shift-receipt',
  imports: [TranslocoDirective],
  templateUrl: './shift-receipt.html',
  styleUrl: './shift-receipt.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Printing the page prints only this.
  host: { class: 'vd-print' },
})
export class ShiftReceipt {
  /** A closed shift. */
  readonly shift = input.required<Shift>();
  /** Adds the sales behind the expected cash (owners and admins). */
  readonly totals = input<ShiftTotals | null>(null);

  protected readonly cash = formatCash;
  protected readonly signed = formatSigned;
  protected readonly dayTime = formatDayTime;

  protected readonly diff = computed(() => shiftDiff(this.shift()) ?? 0);
  protected readonly kind = computed(() => diffKind(this.diff()));
}
