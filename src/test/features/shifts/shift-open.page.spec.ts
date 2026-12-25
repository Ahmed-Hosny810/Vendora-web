import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { expect, it, vi } from 'vitest';
import { TokenStoreService } from '../../../app/core/services/identity/token-store/token-store.service';
import { AppSession } from '../../../app/core/session';
import { ShiftOpenPage } from '../../../app/features/shifts/shift-open/shift-open.page';
import { PosShell } from '../../../app/layouts/pos-layout/pos-shell';
import { ok, refusal } from '../../helpers/shift-fakes';

it('picks the only usable terminal, and says when another shift is on it', async () => {
  TestBed.configureTestingModule({
    imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      PosShell,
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
  const session = TestBed.inject(AppSession);
  session.branches.set([{ id: 'b-1', name: 'Nasr City' }]);
  session.branchId.set('b-1');
  const go = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(ShiftOpenPage);
  const el: HTMLElement = fixture.nativeElement;
  const settle = async () => {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  };
  const noShift = () =>
    http
      .expectOne('/api/v1/CashierShifts/current')
      .flush(...refusal('No open shift was found for this cashier.', 404));

  await settle();
  noShift();
  http
    .expectOne((r) => r.url === '/api/v1/PosTerminals')
    .flush(
      ok([
        { id: 't-1', name: 'Main Counter', status: 'Active' },
        { id: 't-2', name: 'Old one', status: 'Inactive' },
      ]),
    );
  await settle();
  expect(el.textContent).not.toContain('Old one');

  const submit = async () => {
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle();
    return http.expectOne('/api/v1/CashierShifts/open');
  };
  const refused = await submit();
  expect(refused.request.body).toEqual({ branchId: 'b-1', terminalId: 't-1', openingCash: 0 });
  refused.flush(...refusal('The selected terminal is already in use.'));
  await settle();
  expect(el.textContent).toContain('errors.terminalBusy');
  expect(go).not.toHaveBeenCalled();

  (await submit()).flush(ok('s-1'));
  await settle();
  expect(go).toHaveBeenCalledWith('/pos');
});
