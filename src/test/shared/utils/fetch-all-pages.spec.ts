import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { fetchAllPages } from '../../../app/shared/utils/fetch-all-pages';
import { Page } from '../../../app/shared/utils/unwrap';

const page = (items: number[], pageNumber: number, pageSize: number, totalCount: number): Page<number[]> => ({
  items,
  pageNumber,
  pageSize,
  totalCount,
});

describe('fetchAllPages', () => {
  it('reads every page in order and joins the rows', () => {
    const fetch = vi.fn((n: number) =>
      of(n === 1 ? page([1, 2], 1, 2, 5) : n === 2 ? page([3, 4], 2, 2, 5) : page([5], 3, 2, 5)),
    );
    let result: number[] | undefined;
    fetchAllPages(fetch).subscribe((rows) => (result = rows));
    expect(result).toEqual([1, 2, 3, 4, 5]);
    expect(fetch.mock.calls.map((c) => c[0])).toEqual([1, 2, 3]);
  });

  it('asks only once when everything fits in the first page', () => {
    const fetch = vi.fn(() => of(page([1, 2], 1, 50, 2)));
    let result: number[] | undefined;
    fetchAllPages(fetch).subscribe((rows) => (result = rows));
    expect(result).toEqual([1, 2]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('gives an empty list for an empty result', () => {
    let result: number[] | undefined;
    fetchAllPages(() => of(page([], 1, 50, 0))).subscribe((rows) => (result = rows));
    expect(result).toEqual([]);
  });
});
