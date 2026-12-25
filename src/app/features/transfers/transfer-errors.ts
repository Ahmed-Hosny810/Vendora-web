import { toApiError } from '../../shared/utils/to-api-error';

/**
 * The server sends no error codes, so the message text is all there is to go by. Kept here so
 * there is one place to change if the backend adds stable codes.
 */

/** "Insufficient available stock for product…" / "Source stock balance for product… was not found." */
export function isNotEnoughStock(error: unknown): boolean {
  return /insufficient available stock|source stock balance/i.test(toApiError(error).message);
}

/**
 * Someone else moved the transfer on: "This transfer has changed…", "…changed while dispatching",
 * "Only approved transfers can be dispatched."
 */
export function isTransferChanged(error: unknown): boolean {
  return /has changed|changed while|stock write conflicted|only .+ transfers can/i.test(
    toApiError(error).message,
  );
}
