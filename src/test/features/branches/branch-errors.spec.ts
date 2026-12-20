import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { isCodeTaken } from '../../../app/features/branches/branch-errors';

const badRequest = (message: string) =>
  new HttpErrorResponse({ status: 400, error: { succeeded: false, message } });

describe('isCodeTaken', () => {
  it('is true for the branch and the device code messages', () => {
    expect(isCodeTaken(badRequest('Branch code already exists.'))).toBe(true);
    expect(isCodeTaken(badRequest('Device code already exists.'))).toBe(true);
  });

  it('is false for other failures', () => {
    expect(isCodeTaken(badRequest('Your plan allows 1 branch.'))).toBe(false);
    expect(isCodeTaken(new Error('boom'))).toBe(false);
  });
});
