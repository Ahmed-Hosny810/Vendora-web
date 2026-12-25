import { toApiError } from '../../shared/utils/to-api-error';

/**
 * The server sends no error codes, so the message text is all there is to go by. Kept here so
 * there is one place to change if the backend adds stable codes.
 */

/** "Product SKU already exists." / "Product barcode already exists.": which field to fix. */
export function duplicateField(error: unknown): 'sku' | 'barcode' | null {
  const match = /(sku|barcode) already exists/i.exec(toApiError(error).message);
  return match ? (match[1].toLowerCase() as 'sku' | 'barcode') : null;
}

/** "Product limit exceeded. Current limit is 50.": the plan allows no more products. */
export function isProductLimitReached(error: unknown): boolean {
  return /product limit/i.test(toApiError(error).message);
}

/** "This product still has stock…": its first variant has to wait until that is 0. */
export function hasProductStock(error: unknown): boolean {
  return /still has stock/i.test(toApiError(error).message);
}
