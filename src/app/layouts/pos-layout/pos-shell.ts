import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map, of, switchMap } from 'rxjs';

import { CashierShiftsService } from '../../core/services/sales/cashier-shifts/cashier-shifts.service';
import { injectShiftNames } from '../../features/shifts/shift-names';
import { Shift } from '../../features/shifts/shifts.models';
import { toShift } from '../../shared/mappers/shift';

/**
 * My open shift, and what the POS bar shows. One per POS layout, so the bar and the pages
 * (open, close, selling) share one shift instead of each loading it.
 * The branch comes from AppSession (the branch picked for this device).
 */
@Injectable()
export class PosShell {
  private readonly api = inject(CashierShiftsService);
  private readonly loadNames = injectShiftNames();

  private readonly current = rxResource({
    stream: () =>
      this.api
        .getCurrent()
        .pipe(
          switchMap((dto) =>
            dto ? this.loadNames([dto]).pipe(map((names) => toShift(dto, names))) : of(null),
          ),
        ),
  });
  readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.current.hasValue() ? 'ready' : this.current.error() ? 'error' : 'loading',
  );
  /** null: no open shift, or not loaded yet (see status). */
  readonly openShift = computed(() => (this.current.hasValue() ? this.current.value() : null));

  /** The shift that was just closed: the bar turns light and shows "Shift closed". */
  readonly closedShift = signal<Shift | null>(null);
  /** The terminal being picked, before its shift is open. */
  readonly pickedTerminal = signal<string | null>(null);
  readonly terminalName = computed(
    () => (this.closedShift() ?? this.openShift())?.terminalName ?? this.pickedTerminal(),
  );
  /** Sales on hold on this terminal: the number on the "Held sales" button. */
  readonly heldCount = signal(0);

  /** Reads my shift again. What is shown stays until the answer is in. */
  reload(): void {
    this.closedShift.set(null);
    this.current.reload();
  }

  markClosed(shift: Shift): void {
    this.current.set(null);
    this.closedShift.set(shift);
  }
}
