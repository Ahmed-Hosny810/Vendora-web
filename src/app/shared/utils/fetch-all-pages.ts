import { EMPTY, expand, map, Observable, reduce } from 'rxjs';

import { Page } from './unwrap';

/** The backend caps a page at 50 rows. */
export const MAX_PAGE_SIZE = 50;

/**
 * Reads every page of a list, one after the other, and gives the rows together.
 * `fetchPage(n)` asks for page n (1-based); the loop stops when all `totalCount` rows are in.
 */
export function fetchAllPages<T>(
  fetchPage: (pageNumber: number) => Observable<Page<T[]>>,
): Observable<T[]> {
  return fetchPage(1).pipe(
    expand((page) =>
      page.pageNumber * page.pageSize < page.totalCount ? fetchPage(page.pageNumber + 1) : EMPTY,
    ),
    map((page) => page.items),
    reduce((all, items) => [...all, ...items], [] as T[]),
  );
}
