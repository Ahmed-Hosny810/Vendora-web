import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TokenStoreService } from '../../services/identity/token-store/token-store.service';

export const authGuard: CanActivateFn = () => {
  const tokens = inject(TokenStoreService);
  const router = inject(Router);

  return tokens.hasSession() ? true : router.createUrlTree(['/sign-in']);
};
