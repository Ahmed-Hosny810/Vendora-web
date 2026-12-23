import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdjustDrawer } from '../../../app/features/inventory/components/adjust-drawer/adjust-drawer';
import { StockItem } from '../../../app/features/inventory/inventory.models';

const URL = '/api/v1/StockAdjustments/quick';

const item: StockItem = {
  key: 's-1',
  branchId: 'b-1',
  productId: 'p-1',
  variantId: null,
  name: 'Cola',
  variantName: '',
  sku: '',
  unitSymbol: 'pc',
  allowFractions: false,
  onHand: 12,
  reserved: 2,
  lowStockThreshold: 0,
  updatedAt: null,
  rowVersion: 'AAE=',
};

describe('AdjustDrawer', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AdjustDrawer>;
  let el: HTMLElement;
  const close = vi.fn();

  beforeEach(async () => {
    close.mockReset();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: DIALOG_DATA, useValue: { item, branchName: 'Main' } },
        { provide: DialogRef, useValue: { close } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdjustDrawer);
    el = fixture.nativeElement;
    await settle();
  });

  afterEach(() => http.verify());

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  async function pick(kind: 'add' | 'remove' | 'set'): Promise<void> {
    const radios = el.querySelectorAll<HTMLInputElement>('input[name=kind]');
    radios[['add', 'remove', 'set'].indexOf(kind)].dispatchEvent(new Event('change'));
    await settle();
  }

  async function quantity(value: string): Promise<void> {
    const field = el.querySelector<HTMLInputElement>('#ad-qty')!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  async function save(): Promise<void> {
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
  }

  async function refuse(message: string): Promise<string> {
    const req = http.expectOne(URL);
    req.flush({ succeeded: false, message }, { status: 409, statusText: 'Conflict' });
    await settle();
    return req.request.body.requestId;
  }

  const banner = () => el.querySelector('.vd-banner')?.textContent?.trim();

  it('sends what happened, not the new total, and closes when saved', async () => {
    await pick('remove');
    await quantity('3');
    await save();
    const req = http.expectOne(URL);
    expect(req.request.body).toMatchObject({
      branchId: 'b-1',
      productId: 'p-1',
      productVariantId: null,
      kind: 'Remove',
      quantity: 3,
      reason: 'Damaged',
      note: null,
      rowVersion: null,
    });
    req.flush({ succeeded: true, data: 'a-1' });
    await settle();
    expect(close).toHaveBeenCalledWith(true);
  });

  it('sends the version it saw with a count, and explains when it is out of date', async () => {
    await pick('set');
    await quantity('12');
    await save();
    const req = http.expectOne(URL);
    expect(req.request.body).toMatchObject({ kind: 'SetCount', reason: 'Count', rowVersion: 'AAE=' });
    req.flush(
      { succeeded: false, message: 'Stock has changed since you counted. Reload it and count again.' },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();
    expect(banner()).toContain('errors.changedCount');
    expect(close).not.toHaveBeenCalled();
  });

  it('reuses the request id when nothing changed, and makes a new one when it did', async () => {
    await quantity('5');
    await save();
    const first = await refuse('Stock has changed while saving. Try again.');
    expect(banner()).toMatch(/errors\.changed$/);

    await save();
    expect(await refuse('Something else.')).toBe(first);
    expect(banner()).toContain('errors.failed');

    await quantity('6');
    await save();
    expect(await refuse('Stock cannot go below the reserved quantity.')).not.toBe(first);
    expect(banner()).toContain('errors.notEnough');
  });

  it('warns before saving when it would touch reserved stock', async () => {
    await pick('remove');
    await quantity('10');
    expect(el.querySelector('.warn')).toBeNull();
    await quantity('11');
    expect(el.querySelector('.warn')!.textContent).toContain('reserved');
    await quantity('13');
    expect(el.querySelector('.warn')!.textContent).toContain('negative');
  });
});
