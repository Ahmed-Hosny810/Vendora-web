import { toApiError } from '../../shared/utils/to-api-error';
import { CloseShiftError, OpenShiftError } from './shifts.models';

// The server sends no error codes, so the message text is all there is to go by. Kept here so
// there is one place to change if the backend adds stable codes.

export function openShiftError(error: unknown): OpenShiftError {
  const { message } = toApiError(error);
  if (/terminal is already in use/i.test(message)) return 'terminalBusy';
  if (/already has an open shift/i.test(message)) return 'alreadyOpen';
  return /invalid terminal/i.test(message) ? 'terminalGone' : 'failed';
}

export function closeShiftError(error: unknown): CloseShiftError {
  const { message } = toApiError(error);
  if (/less than expected/i.test(message)) return 'short';
  if (/pending operations/i.test(message)) return 'unfinished';
  // Edited, or closed meanwhile (by an owner, or in another tab).
  return /has changed|changed while|already closed|not found/i.test(message) ? 'changed' : 'failed';
}
