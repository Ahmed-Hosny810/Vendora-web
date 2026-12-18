import { inject, Injectable, signal } from '@angular/core';

import { Plan } from '../../core/models';
import { SignupPlanService } from '../../core/services/identity/signup-plan/signup-plan.service';
import { BusinessDetails } from './onboarding.models';

/**
 * What the owner has entered so far, shared by every onboarding page
 * (and by the shop preview, so its sign shows the name while typing).
 *
 * It lives in memory only. TODO(you): if the owner refreshes the page,
 * decide whether to reload it from the API or from sessionStorage.
 */
@Injectable({ providedIn: 'root' })
export class OnboardingDraft {
  /** Step 1. The business-details form edits this signal directly. */
  readonly details = signal<BusinessDetails>({
    nameEn: '',
    nameAr: '',
    type: '',
    inventory: 'track',
  });

  /** Step 2. The plan the owner chose (the whole plan, so Review can show it). */
  readonly plan = signal<Plan | null>(null);

  /**
   * Plan code chosen on the website's pricing section (/sign-up?plan=<code>), kept by the
   * register page in sessionStorage. It may be stale: the plan page ignores a code that is
   * not in the list of active plans.
   */
  readonly websitePlanCode = signal<string | null>(inject(SignupPlanService).get());
}
