import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, describe, expect, it } from 'vitest';
import { AppSession } from '../../../app/core/session';
import { TransferDetailsPage } from '../../../app/features/transfers/transfer-details/transfer-details.page';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';

const URL = '/api/v1/StockTransfers';

const item = (id: string, quantity: number, receivedQuantity = 0, availableAtSource = 50) => ({
  id,
  productNameEn: id,
  variantName: null,
  sku: null,
  unitSymbol: 'pc',
  isDecimalAllowed: false,
  quantity,
  receivedQuantity,
  remainingQuantity: quantity - receivedQuantity,
  availableAtSource,
});

const transfer = (status: string, items: object[], rowVersion = 'V1') => ({
  id: 't-1',
  transferNumber: 'TRF-9f2c41ab00000000000000000000000',
  fromBranchId: 'b-1',
  toBranchId: 'b-2',
  status,
  createdAt: '2026-12-22T10:00:00',
  receivedAt: null,
  rowVersion,
  items,
});

describe('TransferDetailsPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<TransferDetailsPage>;
  let el: HTMLElement;

  async function open(data: object, manager = true): Promise<void> {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        AppShell,
        { provide: AppSession, useValue: { isManager: () => manager } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 't-1' }) } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TransferDetailsPage);
    el = fixture.nativeElement;
    await settle();
    http.expectOne('/api/v1/Branches').flush({
      succeeded: true,
      data: [
        { id: 'b-1', nameEn: 'Nasr City' },
        { id: 'b-2', nameEn: 'Maadi' },
      ],
    });
    await loaded(data);
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  async function loaded(data: object): Promise<void> {
    http.expectOne(`${URL}/t-1`).flush({ succeeded: true, data });
    await settle();
  }

  const primary = () => el.querySelector<HTMLButtonElement>('.acts button:last-child');
  const actions = () =>
    [...el.querySelectorAll('.acts button')].map((b) => b.textContent!.trim().split('.').at(-1));
  const boxes = () => [...el.querySelectorAll<HTMLInputElement>('.arrived input')];
  const banner = () => el.querySelector('.vd-banner')?.textContent?.trim().split('.').at(-1);
  const receiveButton = () => el.querySelector<HTMLButtonElement>('.foot button')!;

  async function type(box: number, value: string): Promise<void> {
    boxes()[box].value = value;
    boxes()[box].dispatchEvent(new Event('input'));
    await settle();
  }

  async function receive(): Promise<void> {
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
  }

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
  });

  it('offers only the next step', async () => {
    await open(transfer('Requested', [item('Cola', 10)]));
    expect(el.querySelector('h1')!.textContent).toMatch(/Nasr City.*Maadi/s);
    expect(el.textContent).toContain('TRF-9F2C41AB');
    expect(actions()).toEqual(['cancel', 'approve']);

    primary()!.click();
    const approve = http.expectOne(`${URL}/approve`);
    expect(approve.request.body).toEqual({ transferId: 't-1', rowVersion: 'V1' });
    approve.flush({ succeeded: true, data: 't-1' });
    await settle();
    await loaded(transfer('Approved', [item('Cola', 10)], 'V2'));
    expect(actions()).toEqual(['cancel', 'send']);
  });

  it('lets inventory staff send, but not approve or cancel', async () => {
    await open(transfer('Requested', [item('Cola', 10)]), false);
    expect(actions()).toEqual([]);
    TestBed.resetTestingModule();
    await open(transfer('Approved', [item('Cola', 10)]), false);
    expect(actions()).toEqual(['send']);
  });

  it('asks before sending, and explains when the source branch is short', async () => {
    await open(transfer('Approved', [item('Cola', 10), item('Rice', 5, 0, 3)]));
    expect(el.querySelectorAll('td.short').length).toBe(1);

    primary()!.click();
    await settle();
    http.expectNone(`${URL}/dispatch`);
    document.querySelector<HTMLButtonElement>('vd-confirm-dialog footer button:last-child')!.click();
    await settle();
    http
      .expectOne(`${URL}/dispatch`)
      .flush(
        { succeeded: false, message: 'Insufficient available stock for product 1.' },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();
    await loaded(transfer('Approved', [item('Cola', 10), item('Rice', 5, 0, 3)]));
    expect(banner()).toBe('notEnough');
  });

  it('receives in parts: only what arrived, and never the same receipt twice', async () => {
    await open(transfer('Dispatched', [item('Cola', 10), item('Rice', 5)]));
    expect(boxes().map((b) => b.value)).toEqual(['10', '5']);

    await type(0, '11');
    expect(receiveButton().disabled).toBe(true);
    await type(0, '');
    expect(receiveButton().disabled).toBe(true);
    await type(0, '1.5');
    expect(receiveButton().disabled).toBe(true);
    await type(0, '0');
    await type(1, '0');
    expect(receiveButton().disabled).toBe(true);

    await type(1, '4');
    await receive();
    const first = http.expectOne(`${URL}/receive`);
    expect(first.request.body).toMatchObject({
      rowVersion: 'V1',
      items: [{ transferItemId: 'Rice', quantity: 4 }],
    });
    first.flush(null, { status: 0, statusText: 'Offline' });
    await settle();
    expect(banner()).toBe('failed');
    expect(boxes()[1].value).toBe('4');

    await receive();
    const again = http.expectOne(`${URL}/receive`);
    expect(again.request.body.idempotencyKey).toBe(first.request.body.idempotencyKey);
    again.flush({ succeeded: true, data: 't-1' });
    await settle();
    await loaded(transfer('PartiallyReceived', [item('Cola', 10), item('Rice', 5, 4)], 'V2'));
    expect(boxes().map((b) => b.value)).toEqual(['10', '1']);
  });

  it('loads the latest when someone else moved it on', async () => {
    await open(transfer('Requested', [item('Cola', 10)]));
    primary()!.click();
    http
      .expectOne(`${URL}/approve`)
      .flush(
        { succeeded: false, message: 'Only requested transfers can be approved.' },
        { status: 409, statusText: 'Conflict' },
      );
    await settle();
    await loaded(transfer('Cancelled', [item('Cola', 10)], 'V2'));
    expect(banner()).toBe('changed');
    expect(actions()).toEqual([]);
    expect(el.querySelector('app-step-line')).toBeNull();
  });
});
