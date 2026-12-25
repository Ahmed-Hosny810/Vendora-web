import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { CashierShiftsService } from '../../services/sales/cashier-shifts/cashier-shifts.service';

/** Selling needs my own open shift; without one, open it first. */
export const openShiftGuard: CanActivateFn = () => {
  const openPage = inject(Router).createUrlTree(['/pos/shift/open']);

  return inject(CashierShiftsService)
    .getCurrent()
    .pipe(
      map((shift) => (shift ? true : openPage)),
      // Can't tell: that page shows the problem, with a "Try again".
      catchError(() => of(openPage)),
    );
};
