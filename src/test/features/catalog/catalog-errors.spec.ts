import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { isDuplicate } from '../../../app/features/catalog/catalog-errors';

const badRequest = (message: string) =>
  new HttpErrorResponse({ status: 400, error: { succeeded: false, message } });

describe('isDuplicate', () => {
  it('is true for the three "already exists" messages', () => {
    expect(isDuplicate(badRequest('Category name already exists.'))).toBe(true);
    expect(isDuplicate(badRequest('Unit symbol already exists.'))).toBe(true);
    expect(isDuplicate(badRequest('Tax rate name already exists.'))).toBe(true);
  });

  it('is false for other failures', () => {
    expect(isDuplicate(badRequest('Parent category is invalid.'))).toBe(false);
    expect(isDuplicate(new Error('network'))).toBe(false);
  });
});
