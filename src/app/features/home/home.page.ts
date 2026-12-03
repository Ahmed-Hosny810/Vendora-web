import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { provideTranslocoScope, TranslocoService } from '@jsverse/transloco';

import { BenefitsSection } from './components/benefits-section/benefits-section';
import { CtaSection } from './components/cta-section/cta-section';
import { FaqSection } from './components/faq-section/faq-section';
import { FeaturesSection } from './components/features-section/features-section';
import { HeroSection } from './components/hero-section/hero-section';
import { HowItWorksSection } from './components/how-it-works-section/how-it-works-section';
import { PricingSection } from './components/pricing-section/pricing-section';
import { RolesSection } from './components/roles-section/roles-section';
import { ShowcaseSection } from './components/showcase-section/showcase-section';
import { TickerSection } from './components/ticker-section/ticker-section';
import { Plan } from '../../core/models';
import { SubscriptionPlansService } from '../../core/services/tenant/SubscriptionPlans/subscription-plans.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { toPlan } from '../../shared/mappers/plan';
import { Router } from '@angular/router';

/**
 * The home page. Its template only lists the sections in order;
 * each section is its own component in ./components.
 *
 * Only pricing needs real data (plans from billing). Everything else is
 * fixed text from public/i18n/home/<lang>.json.
 */
@Component({
  selector: 'app-home-page',
  imports: [
    HeroSection,
    TickerSection,
    BenefitsSection,
    ShowcaseSection,
    FeaturesSection,
    HowItWorksSection,
    RolesSection,
    PricingSection,
    FaqSection,
    CtaSection,
  ],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/home/<lang>.json, only when this page opens.
  // Its keys start with "home.", e.g. t('home.hero.titleA').
  providers: [provideTranslocoScope('home')],
})
export class HomePage {
  private readonly plansService = inject(SubscriptionPlansService);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);
  private readonly planDtos = toSignal(
    this.plansService.getActivePlans().pipe(catchError(() => of(null))),
    { initialValue: undefined },
  );

  // 2. The current language as a signal ('en' | 'ar').
  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  protected readonly plansLoading = computed(() => this.planDtos() === undefined);

  protected readonly plans = computed(() =>
    (this.planDtos() ?? []).map((dto) => toPlan(dto, this.lang() as 'en' | 'ar')),
  );

  protected choosePlan(plan: Plan): void {
    this.router.navigate(['/sign-up'], { queryParams: { plan: plan.code } });
  }
}
