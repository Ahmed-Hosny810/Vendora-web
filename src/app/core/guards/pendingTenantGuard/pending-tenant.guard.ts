import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { landingRoute } from '../../auth/landing-route';
import { TokenStoreService } from '../../services/identity/token-store/token-store.service';

/**
 * For the onboarding steps that create the business (details, plan, review): once the user is
 * a Tenant the business exists and these steps can't run again, so send them to their home.
 */
export const pendingTenantGuard: CanActivateFn = () => {
  const claims = inject(TokenStoreService).claims();
  if (claims?.user_type !== 'Tenant') return true;

  return inject(Router).createUrlTree([landingRoute(claims) ?? '/sign-in']);
};
