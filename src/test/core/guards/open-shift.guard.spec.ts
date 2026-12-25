import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { openShiftGuard } from '../../../app/core/guards/openShiftGuard/open-shift.guard';
import { ok, refusal, shiftDto } from '../../helpers/shift-fakes';

describe('openShiftGuard', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  async function result(...answer: [object, object?]): Promise<string> {
    const answered = firstValueFrom(
      TestBed.runInInjectionContext(() =>
        openShiftGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
      ) as Observable<true | UrlTree>,
    );
    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/CashierShifts/current')
      .flush(...answer);
    return String(await answered);
  }

  it('lets a cashier with an open shift sell', async () => {
    expect(await result(ok(shiftDto()))).toBe('true');
  });

  it('sends the others to open one, also when it can’t tell', async () => {
    expect(await result(...refusal('No open shift was found for this cashier.', 404))).toBe(
      '/pos/shift/open',
    );
    expect(await result(...refusal('Boom', 500))).toBe('/pos/shift/open');
  });
});
