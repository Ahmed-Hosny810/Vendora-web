import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { expect, it } from 'vitest';
import { TokenStoreService } from '../../../app/core/services/identity/token-store/token-store.service';
import { AppSession } from '../../../app/core/session';
import { ShiftHistoryPage } from '../../../app/features/shifts/shift-history/shift-history.page';
import { periodStart } from '../../../app/features/shifts/shifts.models';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';
import { answerPlaces, ok, shiftDto } from '../../helpers/shift-fakes';

it('lists the branch’s shifts with names, and counts what is short', async () => {
  TestBed.configureTestingModule({
    imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      AppShell,
      {
        provide: TokenStoreService,
        useValue: {
          claims: () => ({ sub: 'me', name: 'Ahmed', role: 'TenantOwner' }),
          tenantId: () => 't',
        },
      },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  TestBed.inject(AppSession).branchId.set('b-1');
  const fixture = TestBed.createComponent(ShiftHistoryPage);
  const el: HTMLElement = fixture.nativeElement;
  const settle = async () => {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  };

  await settle();
  const closed = { status: 'Closed', closedAt: '2026-12-24T15:00:00', cashierUserId: 'u-2' };
  const list = http.expectOne((r) => r.url === '/api/v1/CashierShifts');
  expect(list.request.params.get('parameter.filter.branchId')).toBe('b-1');
  expect(list.request.params.get('parameter.filter.fromUtc')).toBe(
    periodStart('week').toISOString(),
  );
  list.flush({
    ...ok([shiftDto(), shiftDto({ id: 's-2', ...closed, expectedCash: 1200, closingCash: 1150 })]),
    pageNumber: 1,
    pageSize: 50,
    totalCount: 2,
  });
  answerPlaces(http);
  const names = http.expectOne('/api/v1/tenant-users/names');
  expect(names.request.body).toEqual({ userIds: ['u-2'] }); // my own name is known
  names.flush(ok({ 'u-2': 'Sara Ali' }));
  await settle();

  const rows = [...el.querySelectorAll('tbody tr')].map((r) => r.textContent!);
  expect(rows[0]).toMatch(/Main Counter.*Nasr City.*Ahmed.*openNow.*—/s);
  expect(rows[1]).toMatch(/Sara Ali.*1,200\.00.*1,150\.00.*−50\.00/s);
  expect(el.querySelectorAll('app-kpi-card')[2].textContent).toContain('1');
  http.verify();
});

it('starts a period at midnight, counting today', () => {
  const now = new Date(2026, 11, 3, 14, 30);
  expect(periodStart('today', now)).toEqual(new Date(2026, 11, 3));
  expect(periodStart('week', now)).toEqual(new Date(2026, 10, 27));
});
