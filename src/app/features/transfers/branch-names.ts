import { computed, inject, Signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

import { BranchesService } from '../../core/services/branch/branches/branches.service';

/**
 * Looks up a branch's name by its id, inactive branches too (the session only knows the active
 * ones). Shows "—" until it is loaded, or when it can't be. Call it where a page's fields are set up.
 */
export function injectBranchNames(): Signal<(id: string) => string> {
  const api = inject(BranchesService);
  const branches = rxResource({ stream: () => api.list().pipe(catchError(() => of([]))) });
  return computed(() => {
    const list = branches.hasValue() ? branches.value() : [];
    const names = new Map(list.map((b) => [b.id, b.nameEn]));
    return (id: string) => names.get(id) ?? '—';
  });
}
