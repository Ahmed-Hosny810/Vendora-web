import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import {
  LucideArrowLeft,
  LucideArrowRight,
  LucideCircleExclamationPoint,
  LucideInfo,
} from '@lucide/angular';

import { OnboardingStage } from '../../../layouts/onboarding-layout/onboarding-stage';
import { Plan } from '../../../core/models';
import { SubscriptionPlanDto } from '../../../core/models/tenant/subscription-plan.dto';
import { SubscriptionPlansService } from '../../../core/services/tenant/SubscriptionPlans/subscription-plans.service';
import { toPlan } from '../../../shared/mappers/plan';
import { PlanCard } from '../../../shared/components/app';
import { VdButton } from '../../../shared/components/ui';
import { ErrorBox } from '../components/error-box/error-box';
import { OnbHead } from '../components/onb-head/onb-head';
import { OnboardingDraft } from '../onboarding-draft';

/**
 * Step 2 of 4: choose a monthly plan.
 *  - loading: three skeleton cards, Continue disabled
 *  - ready:   plan cards. The plan picked on the website is preselected
 *             and gets a "From the website" tag and a banner.
 *  - error:   "We couldn't load the plans" + Try again
 */
@Component({
  selector: 'app-plan-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    OnbHead,
    PlanCard,
    ErrorBox,
    LucideArrowLeft,
    LucideArrowRight,
    LucideCircleExclamationPoint,
    LucideInfo,
  ],
  templateUrl: './plan.page.html',
  styleUrl: './plan.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanPage {
  protected readonly draft = inject(OnboardingDraft);
  private readonly plansService = inject(SubscriptionPlansService);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  private readonly planDtos = signal<SubscriptionPlanDto[]>([]);

  /** The current language, so names and descriptions follow a language switch. */
  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });
  protected readonly plans = computed<Plan[]>(() =>
    this.planDtos().map((dto) => toPlan(dto, this.lang() as 'en' | 'ar')),
  );

  /** Continue was pressed with no plan chosen. */
  protected readonly tried = signal(false);

  protected readonly selectedId = computed(() => this.draft.plan()?.id ?? null);
  protected readonly missing = computed(() => this.tried() && !this.selectedId());

  /** The website plan, if it is in the list. */
  protected readonly websitePlan = computed(
    () => this.plans().find((plan) => plan.code === this.draft.websitePlanCode()) ?? null,
  );

  constructor() {
    inject(OnboardingStage).show({ step: 1, caption: 'plan', compact: true });
    this.loadPlans();

    // When the plans arrive: preselect the website plan if nothing is chosen yet.
    effect(() => {
      const website = this.websitePlan();
      if (website && !this.draft.plan()) this.draft.plan.set(website);
    });

    // After a language switch the chosen plan is re-mapped, so Review shows the same language.
    effect(() => {
      const chosen = this.draft.plan();
      const fresh = chosen && this.plans().find((plan) => plan.id === chosen.id);
      if (fresh && fresh.name !== chosen.name) this.draft.plan.set(fresh);
    });
  }

  protected loadPlans(): void {
    this.status.set('loading');
    this.plansService
      .getActivePlans()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dtos) => {
          this.planDtos.set(dtos);
          this.status.set('ready');
        },
        error: () => this.status.set('error'),
      });
  }

  protected select(plan: Plan): void {
    this.draft.plan.set(plan);
  }

  protected onContinue(): void {
    if (!this.selectedId()) {
      this.tried.set(true);
      return;
    }
    void this.router.navigateByUrl('/onboarding/review');
  }
}
