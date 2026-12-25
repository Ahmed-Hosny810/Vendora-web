import { HttpTestingController } from '@angular/common/http/testing';

/** A shift as the Sales service sends it: mine, open, on terminal t-1 of branch b-1. */
export const shiftDto = (more: object = {}) => ({
  id: 's-1',
  branchId: 'b-1',
  terminalId: 't-1',
  cashierUserId: 'me',
  openingCash: 1000,
  closingCash: null,
  expectedCash: null,
  difference: null,
  status: 'Open',
  openedAt: '2026-12-25T07:00:00',
  closedAt: null,
  rowVersion: 'v1',
  ...more,
});

export const ok = (data: unknown) => ({ succeeded: true, data });

/** Answers the branch and terminal lists a shift's names come from. */
export function answerPlaces(http: HttpTestingController): void {
  http.expectOne('/api/v1/Branches').flush(ok([{ id: 'b-1', nameEn: 'Nasr City' }]));
  http
    .expectOne((r) => r.url === '/api/v1/PosTerminals')
    .flush(ok([{ id: 't-1', name: 'Main Counter', status: 'Active' }]));
}

/** Refuses the way the Sales service does. */
export function refusal(message: string, status = 400): [object, object] {
  return [
    { succeeded: false, message },
    { status, statusText: 'x' },
  ];
}
