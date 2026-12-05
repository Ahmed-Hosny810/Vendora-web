import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Area, canEnter } from '../../auth/area-access';
import { landingRoute } from '../../auth/landing-route';
import { TokenStoreService } from '../../services/identity/token-store/token-store.service';

/** Allows the route only for users who belong in `area`; others go to their own home. */
export const areaGuard =
  (area: Area): CanActivateFn =>
  () => {
    const tokens = inject(TokenStoreService);
    const router = inject(Router);

    const claims = tokens.claims();
    if (!claims) return router.createUrlTree(['/sign-in']);
    if (canEnter(area, claims)) return true;

    return router.createUrlTree([landingRoute(claims) ?? '/sign-in']);
  };
