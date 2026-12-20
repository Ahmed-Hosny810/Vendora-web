import { toApiError } from '../../shared/utils/to-api-error';

/**
 * The server says "Branch code already exists." or "Device code already exists." and sends no
 * error code, so the message is all there is to go by. Kept here so there is one place to change
 * if the backend adds a stable code.
 */
export function isCodeTaken(error: unknown): boolean {
  return /already exists/i.test(toApiError(error).message);
}
