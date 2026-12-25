import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { expect, it } from 'vitest';
import { TokenStoreService } from '../../../app/core/services/identity/token-store/token-store.service';
import { ShiftClosePage } from '../../../app/features/shifts/shift-close/shift-close.page';
import { PosShell } from '../../../app/layouts/pos-layout/pos-shell';
import { answerPlaces, ok, refusal, shiftDto } from '../../helpers/shift-fakes';

it('hides the expected cash, warns about a shortage, and closes once confirmed', async () => {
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
  const fixture = TestBed.createComponent(ShiftClosePage);
  const el: HTMLElement = fixture.nativeElement;
  const settle = async () => {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  };
  const button = (text: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent!.includes(text))!;
  const type = (value: string) => {
    const input = el.querySelector<HTMLInputElement>('#sc-count')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const closeRequest = () => http.expectOne('/api/v1/CashierShifts/close');

  await settle();
  http.expectOne('/api/v1/CashierShifts/current').flush(ok(shiftDto()));
  answerPlaces(http);
  await settle();
  expect(el.textContent).toMatch(/Ahmed.*Nasr City.*Main Counter.*1,000\.00/s);
  expect(el.querySelector('app-cash-diff')).toBeNull();

  // Nothing counted yet: nothing is sent.
  button('close.close').click();
  await settle();
  expect(el.textContent).toContain('errors.counted');

  type('980.5');
  button('close.close').click();
  await settle();
  const first = closeRequest();
  expect(first.request.body).toEqual({
    shiftId: 's-1',
    closingCash: 980.5,
    confirmShortage: false,
    rowVersion: 'v1',
  });
  first.flush(...refusal('The counted cash is less than expected. Count again or confirm.'));
  await settle();
  expect(el.textContent).toContain('close.shortTitle');

  // Another count takes the warning away.
  type('990');
  await settle();
  expect(el.textContent).not.toContain('close.shortTitle');
  button('close.close').click();
  await settle();
  closeRequest().flush(...refusal('The counted cash is less than expected.'));
  await settle();

  button('closeAnyway').click();
  await settle();
  const second = closeRequest();
  expect(second.request.body).toMatchObject({ closingCash: 990, confirmShortage: true });
  second.flush(
    ok({ shiftId: 's-1', expectedCash: 1000, closingCash: 990, closedAt: '2026-12-25T15:00:00' }),
  );
  await settle();
  expect(el.querySelector('app-cash-diff')!.textContent).toMatch(/shortage.*−10\.00/s);
  expect(el.querySelector('app-shift-receipt')).not.toBeNull();
  expect(TestBed.inject(PosShell).openShift()).toBeNull();
  http.verify();
});
