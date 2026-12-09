import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { map, of, switchMap, tap } from 'rxjs';
import {
  LucideArrowLeft,
  LucideCheck,
  LucideCircleExclamationPoint,
  LucidePencil,
  LucideRefreshCw,
} from '@lucide/angular';

import { AuthService } from '../../../core/services/identity/auth/auth.service';
import { SignupPlanService } from '../../../core/services/identity/signup-plan/signup-plan.service';
import { TenantOnboardingService } from '../../../core/services/identity/tenant-onboarding/tenant-onboarding.service';
import { TokenStoreService } from '../../../core/services/identity/token-store/token-store.service';
import { OnboardingStage } from '../../../layouts/onboarding-layout/onboarding-stage';
import { ApiError } from '../../../shared/models/ApiError';
import { ToastService, VdButton } from '../../../shared/components/ui';
import { OnbHead } from '../components/onb-head/onb-head';
import { OnboardingDraft } from '../onboarding-draft';
import { toCreateTenantRequest } from '../onboarding-request';

/**
 * Step 3 of 4: check everything, then create the business.
 *  - idle:       the summary card + Create business
 *  - submitting: button busy, Back and Edit locked (no double submit)
 *  - error:      danger banner, the button becomes Try again
 */
@Component({
  selector: 'app-review-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    OnbHead,
    LucideArrowLeft,
    LucideCheck,
    LucideCircleExclamationPoint,
    LucidePencil,
    LucideRefreshCw,
  ],
  templateUrl: './review.page.html',
  styleUrl: './review.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewPage {
  protected readonly draft = inject(OnboardingDraft);
  protected readonly details = this.draft.details;
  protected readonly plan = this.draft.plan;
  protected readonly limitKeys = ['branches', 'products', 'cashiers'] as const;

  private readonly onboarding = inject(TenantOnboardingService);
  private readonly auth = inject(AuthService);
  private readonly tokens = inject(TokenStoreService);
  private readonly signupPlan = inject(SignupPlanService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly status = signal<'idle' | 'submitting' | 'error'>('idle');
  protected readonly busy = computed(() => this.status() === 'submitting');
  /** What the server said when it refused (empty for a network failure). */
  protected readonly serverMessage = signal('');

  /**
   * True once the business exists. A retry then only refreshes the tokens: creating again
   * would be refused ("already linked to a tenant").
   */
  private created = false;

  constructor() {
    inject(OnboardingStage).show({ step: 2, caption: 'review', compact: true });
  }

  protected create(): void {
    const plan = this.plan();
    if (this.busy() || !plan) return;

    this.status.set('submitting');
    this.serverMessage.set('');

    const created$ = this.created
      ? of(undefined)
      : this.onboarding.create(toCreateTenantRequest(this.details(), plan)).pipe(
          tap(() => {
            this.created = true;
            this.signupPlan.clear();
          }),
          map(() => undefined),
        );

    created$
      .pipe(
        // The ID token still says PendingTenant: new tokens carry the tenant and the owner role.
        switchMap(() => this.auth.refresh()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => void this.router.navigateByUrl('/onboarding/invoice'),
        error: (error) => {
          if (this.created && !this.tokens.hasSession()) {
            // The business exists but the session ended while refreshing: signing in again
            // gives the new tokens.
            this.toast.info(this.transloco.translate('onboarding.review.signInAgain'));
            void this.router.navigateByUrl('/sign-in');
            return;
          }
          this.serverMessage.set(error instanceof ApiError ? error.message : '');
          this.status.set('error');
        },
      });
  }
}
