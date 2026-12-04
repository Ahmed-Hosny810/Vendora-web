import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { LucideInfo } from '@lucide/angular';

import { SectionHeading } from '../../../../shared/components/marketing/section-heading/section-heading';
import { Plan } from '../../../../core/models';
import { PlanComparison } from './plan-comparison/plan-comparison';
import { PricingCard } from './pricing-card/pricing-card';

/**
 * Pricing: plan cards and a comparison table.
 *
 * Shows whatever plans it receives. While `loading` is true it shows grey
 * placeholder cards.
 *
 * @example
 * <app-pricing-section
 *   [plans]="plans()"
 *   [loading]="loading()"
 *   (planChosen)="choosePlan($event)"
 * />
 */
@Component({
  selector: 'app-pricing-section',
  imports: [TranslocoDirective, SectionHeading, PricingCard, PlanComparison, LucideInfo],
  templateUrl: './pricing-section.html',
  styleUrl: './pricing-section.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PricingSection {
  readonly plans = input<readonly Plan[]>([]);
  readonly loading = input(false);
  /** The user clicked "Choose this plan" on a card. */
  readonly planChosen = output<Plan>();

  /** Three grey cards while loading. */
  protected readonly placeholders = [1, 2, 3];
}
