import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { PaymentReturnService } from '../../services/tenant/payment-return/payment-return.service';
import { TenantsService } from '../../services/tenant/tenants/tenants.service';

/**
 * The one address Paymob returns to (/payment/result). It never shows a page: it sends the
 * browser on to the onboarding or the billing result page and keeps Paymob's query string.
 *
 *  1. The note left before leaving for Paymob says which flow started the payment.
 *  2. Without it (a new tab), a business that is still Pending is paying for the first time.
 */
export const paymentReturnGuard: CanActivateFn = (route) => {
  const router = inject(Router);
  const queryParams = route.queryParams;

  const to = (flow: 'onboarding' | 'billing') =>
    router.createUrlTree([flow === 'onboarding' ? '/onboarding/payment' : '/billing/payment'], {
      queryParams,
    });

  const flow = inject(PaymentReturnService).get();
  if (flow) return to(flow);

  return inject(TenantsService)
    .getCurrent()
    .pipe(
      map((tenant) => to(tenant.status === 'Pending' ? 'onboarding' : 'billing')),
      catchError(() => of(to('billing'))),
    );
};
