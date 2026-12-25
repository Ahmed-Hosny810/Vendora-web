import { toApiError } from '../../shared/utils/to-api-error';

/**
 * The server sends no error codes, so the message text is all there is to go by. Kept here so
 * there is one place to change if the backend adds stable codes.
 */

/** "Stock cannot go below the reserved quantity." */
export function isBelowReserved(error: unknown): boolean {
  return /reserved quantity/i.test(toApiError(error).message);
}

/** "Stock has changed since you counted…" / "Stock has changed while saving…" */
export function isStockChanged(error: unknown): boolean {
  return /stock has changed/i.test(toApiError(error).message);
}

/** The three ways the threshold endpoint says that the stock moved on: "This balance has changed…" */
export function isBalanceChanged(error: unknown): boolean {
  return /(balance has|stock|stock alert) changed/i.test(toApiError(error).message);
}

/**
 * "Stock is already initialized for this item."
 */
export function isAlreadyCounted(error: unknown): boolean {
  return /already initialized/i.test(toApiError(error).message);
}
