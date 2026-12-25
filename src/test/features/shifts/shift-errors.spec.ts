import { expect, it } from 'vitest';
import { closeShiftError, openShiftError } from '../../../app/features/shifts/shift-errors';
import { ApiError } from '../../../app/shared/models/ApiError';

const error = (message: string) => new ApiError(message, [], 400);

it('reads why a shift couldn’t be opened', () => {
  expect(openShiftError(error('The selected terminal is already in use.'))).toBe('terminalBusy');
  expect(openShiftError(error('This cashier already has an open shift.'))).toBe('alreadyOpen');
  expect(openShiftError(error('Invalid terminal.'))).toBe('terminalGone');
  expect(openShiftError(new Error('offline'))).toBe('failed');
});

it('reads why a shift couldn’t be closed', () => {
  const read = (message: string) => closeShiftError(error(message));
  expect(read('The counted cash is less than expected. Count again or confirm the shortage.')).toBe(
    'short',
  );
  expect(read('Finish your pending operations before closing your shift.')).toBe('unfinished');
  expect(read('This shift has changed. Reload it before completing.')).toBe('changed');
  expect(read('This shift changed while closing. Reload the summary and try again.')).toBe(
    'changed',
  );
  expect(read('This shift is already closed.')).toBe('changed');
  expect(read('Boom')).toBe('failed');
});
