import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TokenStoreService } from '../../services/identity/token-store/token-store.service';
import { landingRoute } from '../../auth/landing-route';

export const guestGuard: CanActivateFn = () => {
  const tokens = inject(TokenStoreService);
  const router = inject(Router);

  const claims = tokens.claims();
  if (!tokens.hasSession() || !claims) return true;

  const home = landingRoute(claims);

  return home ? router.createUrlTree([home]) : true;
};
