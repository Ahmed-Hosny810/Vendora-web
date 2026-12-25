import { toApiError } from '../../shared/utils/to-api-error';
import { PaymentSaveResult } from './payment-methods.models';

/**
 * Turns a failed save into what the drawer shows. The server sends no error codes, so the
 * message text is all there is to go by. Kept here so there is one place to change if the
 * backend adds stable codes.
 */
export function paymentSaveError(error: unknown): Exclude<PaymentSaveResult, 'saved'> {
  const { message } = toApiError(error);
  if (/code already exists/i.test(message)) return 'codeTaken';
  if (/cannot change iscash/i.test(message)) return 'cashLocked';
  // "This payment method has changed…" / "…changed while saving…"
  return /has changed|changed while/i.test(message) ? 'changed' : 'failed';
}
