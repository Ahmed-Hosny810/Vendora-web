import { describe, expect, it } from 'vitest';
import { toQueryParams } from '../../../app/shared/utils/query-params';

describe('toQueryParams', () => {
  it('writes nested objects as dotted keys and skips empty values', () => {
    const params = toQueryParams({
      pageSize: 1,
      orderDescending: true,
      filter: { status: 'Unpaid', dueDate: undefined },
      includes: null,
    });

    expect(params.get('pageSize')).toBe('1');
    expect(params.get('orderDescending')).toBe('true');
    expect(params.get('filter.status')).toBe('Unpaid');
    expect(params.has('filter.dueDate')).toBe(false);
    expect(params.has('includes')).toBe(false);
  });

  it('returns no params for an undefined query', () => {
    expect(toQueryParams(undefined).keys()).toEqual([]);
  });
});
