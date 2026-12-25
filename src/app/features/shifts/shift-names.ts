import { inject } from '@angular/core';
import { catchError, defaultIfEmpty, forkJoin, map, Observable, of } from 'rxjs';

import { CashierShiftDto } from '../../core/models/sales/cashier-shift.dto';
import { BranchesService } from '../../core/services/branch/branches/branches.service';
import { PosTerminalsService } from '../../core/services/branch/pos-terminals/pos-terminals.service';
import { TenantUsersService } from '../../core/services/identity/tenant-users/tenant-users.service';
import { TokenStoreService } from '../../core/services/identity/token-store/token-store.service';

/** Looks up names by id. "—" when a name can't be read. */
export interface ShiftNames {
  branch(id: string): string;
  terminal(id: string): string;
  cashier(id: string): string;
}

/**
 * A shift only has ids: its branch and terminal live in the Branch service and its cashier in
 * Identity. Gives a function that reads the names some shifts need, in one round. A name that
 * can't be read never hides the shift. Call it where a class's fields are set up.
 */
export function injectShiftNames(): (shifts: CashierShiftDto[]) => Observable<ShiftNames> {
  const branchesApi = inject(BranchesService);
  const terminalsApi = inject(PosTerminalsService);
  const usersApi = inject(TenantUsersService);
  const claims = inject(TokenStoreService).claims;

  return (shifts) => {
    const me = claims();
    const branchIds = [...new Set(shifts.map((s) => s.branchId))];
    // My own name is already known.
    const others = [...new Set(shifts.map((s) => s.cashierUserId))].filter((id) => id !== me?.sub);

    return forkJoin({
      branches: (branchIds.length ? branchesApi.list() : of([])).pipe(catchError(() => of([]))),
      terminals: forkJoin(
        branchIds.map((id) => terminalsApi.listByBranch(id).pipe(catchError(() => of([])))),
      ).pipe(defaultIfEmpty([])),
      users: (others.length ? usersApi.names(others) : of({})).pipe(catchError(() => of({}))),
    }).pipe(
      map(({ branches, terminals, users }) => {
        const branchNames = new Map(branches.map((b) => [b.id, b.nameEn]));
        const terminalNames = new Map(terminals.flat().map((t) => [t.id, t.name]));
        const userNames = new Map<string, string>(Object.entries(users));
        if (me) userNames.set(me.sub, me.given_name || me.name);
        return {
          branch: (id) => branchNames.get(id) ?? '—',
          terminal: (id) => terminalNames.get(id) ?? '—',
          cashier: (id) => userNames.get(id) ?? '—',
        };
      }),
    );
  };
}
