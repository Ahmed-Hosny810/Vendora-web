import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { VdButton, VdMoney } from '../../../../../shared/components/ui';
import { Plan } from '../../../../../core/models';

/**
 * One plan: name, price, "Choose this plan" and its limits.
 *
 * @example
 * <app-pricing-card [plan]="plan" (choose)="onChoose($event)" />
 */
@Component({
  selector: 'app-pricing-card',
  imports: [TranslocoDirective, VdButton, VdMoney],
  templateUrl: './pricing-card.html',
  styleUrl: './pricing-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PricingCard {
  readonly plan = input.required<Plan>();
  /** The user clicked "Choose this plan". Emits the plan. */
  readonly choose = output<Plan>();

  /** Rows of the limits list, in order. */
  protected readonly limits = ['branches', 'products', 'cashiers'] as const;
}
