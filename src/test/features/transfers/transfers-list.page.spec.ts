import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { expect, it } from 'vitest';
import { TransfersListPage } from '../../../app/features/transfers/transfers-list/transfers-list.page';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';

it('lists transfers with their branches, and filters by status on the server', async () => {
  TestBed.configureTestingModule({
    imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), AppShell],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(TransfersListPage);
  const el: HTMLElement = fixture.nativeElement;
  const settle = async () => {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  };
  const answer = async (rows: object[]) => {
    const req = http.expectOne((r) => r.url === '/api/v1/StockTransfers');
    req.flush({
      succeeded: true,
      data: rows,
      pageNumber: 1,
      pageSize: 20,
      totalCount: rows.length,
    });
    await settle();
    return req.request.params;
  };

  await settle();
  http
    .expectOne('/api/v1/Branches')
    .flush({ succeeded: true, data: [{ id: 'b-1', nameEn: 'Nasr City', status: 'Inactive' }] });
  const params = await answer([
    {
      id: 't-1',
      transferNumber: 'TRF-9f2c41ab0000',
      fromBranchId: 'b-1',
      toBranchId: 'gone',
      status: 'Dispatched',
      createdAt: '2026-12-22T10:00:00',
      receivedAt: null,
    },
  ]);
  expect(params.get('parameter.orderDescending')).toBe('true');
  expect(params.has('parameter.filter.status')).toBe(false);
  const row = el.querySelector('tbody tr')!;
  expect(row.querySelector('a')!.getAttribute('href')).toBe('/transfers/t-1');
  expect(row.textContent).toMatch(/TRF-9F2C41AB.*Nasr City.*—.*status\.sent/s);

  el.querySelectorAll<HTMLButtonElement>('.vd-chip')[3].click();
  await settle();
  expect((await answer([])).get('parameter.filter.status')).toBe('Dispatched');
  expect(el.querySelector('.no-match')).not.toBeNull();
  http.verify();
});
