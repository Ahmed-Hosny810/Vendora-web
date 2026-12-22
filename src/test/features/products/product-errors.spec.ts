import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { duplicateField, isProductLimitReached } from '../../../app/features/products/product-errors';

const badRequest = (message: string) =>
  new HttpErrorResponse({ status: 400, error: { succeeded: false, message } });

describe('duplicateField', () => {
  it('says which field is already used', () => {
    expect(duplicateField(badRequest('Product SKU already exists.'))).toBe('sku');
    expect(duplicateField(badRequest('Product barcode already exists.'))).toBe('barcode');
  });

  it('is null for other failures', () => {
    expect(duplicateField(badRequest('Category is inactive.'))).toBeNull();
    expect(duplicateField(new Error('network'))).toBeNull();
  });
});

describe('isProductLimitReached', () => {
  it('is true only for the plan limit message', () => {
    expect(isProductLimitReached(badRequest('Product limit exceeded. Current limit is 50.'))).toBe(true);
    expect(isProductLimitReached(badRequest('Product SKU already exists.'))).toBe(false);
  });
});
