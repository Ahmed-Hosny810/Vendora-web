import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { form, FormField, readonly, submit, validate } from '@angular/forms/signals';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  LucideCircleExclamationPoint,
  LucideLock,
  LucideTriangleExclamationPoint,
} from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import { CashierShiftsService } from '../../../../core/services/sales/cashier-shifts/cashier-shifts.service';
import { VdButton } from '../../../../shared/components/ui';
import { toClosedShift } from '../../../../shared/mappers/shift';
import { closeShiftError } from '../../shift-errors';
import { CloseShiftError, isCashAmount, Shift } from '../../shifts.models';

/**
 * Count the drawer and close a shift: my own (Close shift page) or, for owners and admins,
 * anyone's (shift details). The expected cash is not shown before the count. If the count is
 * short, the server says so (not by how much), and the user counts again or closes anyway.
 * Needs the "shifts" translations. Buttons placed inside go next to "Close shift".
 */
@Component({
  selector: 'app-close-shift-form',
  imports: [
    TranslocoDirective,
    FormField,
    VdButton,
    LucideCircleExclamationPoint,
    LucideLock,
    LucideTriangleExclamationPoint,
  ],
  templateUrl: './close-shift-form.html',
  styleUrl: './close-shift-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CloseShiftForm {
  readonly shift = input.required<Shift>();
  /** The shift as it was closed: expected, counted and closing time. */
  readonly closed = output<Shift>();
  /** The shift isn't what the page shows any more: load it again. */
  readonly changed = output<void>();

  private readonly api = inject(CashierShiftsService);
  private readonly countInput = viewChild.required<ElementRef<HTMLInputElement>>('count');

  protected readonly model = signal<{ countedCash: number | null }>({ countedCash: null });
  protected readonly closeForm = form(this.model, (f) => {
    validate(f.countedCash, ({ value }) => (isCashAmount(value()) ? null : { kind: 'amount' }));
    readonly(f.countedCash, () => this.closing());
  });

  /** Typing another count clears the last answer. */
  protected readonly status = linkedSignal<unknown, 'idle' | 'closing' | CloseShiftError>({
    source: this.model,
    computation: () => 'idle',
  });
  protected readonly closing = computed(() => this.status() === 'closing');
  protected readonly countError = computed(() => {
    const field = this.closeForm.countedCash();
    return field.touched() && field.invalid();
  });

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    await this.close(false);
    if (this.countError()) this.countInput().nativeElement.focus();
  }

  protected async close(confirmShortage: boolean): Promise<void> {
    if (this.closing()) return;
    await submit(this.closeForm, async () => {
      const shift = this.shift();
      this.status.set('closing');
      try {
        const result = await firstValueFrom(
          this.api.close({
            shiftId: shift.id,
            closingCash: this.model().countedCash ?? 0,
            confirmShortage,
            rowVersion: shift.rowVersion,
          }),
        );
        this.closed.emit(toClosedShift(shift, result));
      } catch (error) {
        const reason = closeShiftError(error);
        this.status.set(reason);
        if (reason === 'changed') this.changed.emit();
      }
    });
  }

  protected countAgain(): void {
    this.status.set('idle');
    // The field is ready again after this change is drawn.
    setTimeout(() => this.countInput().nativeElement.select());
  }
}
