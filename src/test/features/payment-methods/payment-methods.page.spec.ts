import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppSession } from '../../../app/core/session';
import { PaymentMethodsPage } from '../../../app/features/payment-methods/payment-methods/payment-methods.page';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';

const URL = '/api/v1/PaymentMethods';

const method = (code: string, sortOrder: number, extra: object = {}) => ({
  id: code.toLowerCase(),
  name: code,
  code,
  isActive: true,
  isCash: code === 'CASH',
  requiresReferenceNumber: false,
  sortOrder,
  rowVersion: 'V' + sortOrder,
  ...extra,
});

describe('PaymentMethodsPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PaymentMethodsPage>;
  let el: HTMLElement;
  const reloadWorkspace = vi.fn();

  async function open(rows: object[]): Promise<void> {
    reloadWorkspace.mockReset();
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: { paymentMethods: { list: { suggested: { CARD: 'Card' } } } } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        AppShell,
        { provide: AppSession, useValue: { reloadWorkspace } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaymentMethodsPage);
    el = fixture.nativeElement;
    await settle();
    await answer(rows);
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  async function answer(rows: object[]): Promise<void> {
    http
      .expectOne((r) => r.url === URL && r.method === 'GET')
      .flush({ succeeded: true, data: rows, pageNumber: 1, pageSize: 50, totalCount: rows.length });
    await settle();
  }

  const codes = () => [...el.querySelectorAll('.code')].map((c) => c.textContent!.trim());
  const row = (i: number) => el.querySelectorAll('.slot')[i];
  const arrow = (i: number, down: boolean) =>
    row(i).querySelectorAll<HTMLButtonElement>('.acts button')[down ? 1 : 0];
  const toggle = (i: number) => row(i).querySelector<HTMLButtonElement>('.toggle')!;
  const quick = () => [...el.querySelectorAll<HTMLButtonElement>('.quick button')];

  // The drawer opens in an overlay, outside the page.
  const drawer = () => document.querySelector<HTMLElement>('app-payment-method-drawer')!;
  async function type(id: string, value: string): Promise<void> {
    const field = drawer().querySelector<HTMLInputElement>(id)!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('blur'));
    await settle();
  }
  async function save(): Promise<void> {
    drawer().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
  }

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
    document.querySelectorAll('.cdk-overlay-container').forEach((o) => o.remove());
  });

  it('starts a new shop with one click, with an optional reference', async () => {
    await open([]);
    expect(quick().length).toBe(4);
    quick()[1].click();
    await settle();
    const req = http.expectOne({ url: URL, method: 'POST' });
    expect(req.request.body).toMatchObject({
      code: 'CARD',
      isCash: false,
      requiresReferenceNumber: false,
      sortOrder: 1,
    });
    req.flush({ succeeded: true, data: 'card' });
    await settle();
    await answer([method('CARD', 1)]);
    expect(codes()).toEqual(['CARD']);
    expect(quick().length).toBe(3); // the ones still missing
    expect(reloadWorkspace).toHaveBeenCalled();
  });

  it('moves a method at once and saves the whole order together', async () => {
    await open([method('CASH', 1), method('CARD', 2), method('WALLET', 3)]);
    arrow(0, false).click(); // already first
    arrow(2, false).click();
    await settle();
    expect(codes()).toEqual(['CASH', 'WALLET', 'CARD']);
    arrow(0, true).click(); // ignored while the first move is saved
    const req = http.expectOne(`${URL}/order`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ paymentMethodIds: ['cash', 'wallet', 'card'] });
    req.flush({ succeeded: true, data: true });
    await settle();
    await answer([method('CASH', 1), method('WALLET', 2), method('CARD', 3)]);
    expect(codes()).toEqual(['CASH', 'WALLET', 'CARD']);
  });

  it('puts the order back when it can’t be saved', async () => {
    const rows = [method('CASH', 1), method('CARD', 2)];
    await open(rows);
    arrow(0, true).click();
    await settle();
    expect(codes()).toEqual(['CARD', 'CASH']);
    http
      .expectOne(`${URL}/order`)
      .flush({ succeeded: false, message: 'x' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(codes()).toEqual(['CASH', 'CARD']);
    await answer(rows);
  });

  it('turns a method off without changing anything else, and warns when none is left', async () => {
    await open([method('CARD', 4, { requiresReferenceNumber: true })]);
    toggle(0).click();
    await settle();
    const req = http.expectOne(`${URL}/card`);
    expect(req.request.body).toEqual({
      paymentMethodId: 'card',
      name: 'CARD',
      code: 'CARD',
      isCash: false,
      requiresReferenceNumber: true,
      sortOrder: 4,
      isActive: false,
      rowVersion: 'V4',
    });
    req.flush({ succeeded: true, data: 'card' });
    await settle();
    await answer([method('CARD', 4, { isActive: false })]);
    expect(el.querySelector('.vd-banner')!.textContent).toContain('noneActive');
  });

  it('adds one from the drawer: suggests the code, and never asks cash for a reference', async () => {
    await open([method('CASH', 1)]);
    el.querySelector<HTMLButtonElement>('app-page-head button')!.click();
    await settle();
    await type('#pm-name', 'Meeza card');
    expect(drawer().querySelector<HTMLInputElement>('#pm-code')!.value).toBe('MEEZA_CARD');

    const switches = () => drawer().querySelectorAll<HTMLInputElement>('[role=switch]');
    switches()[1].click();
    await settle();
    switches()[0].click();
    await settle();
    expect(switches().length).toBe(1);

    await save();
    const req = http.expectOne({ url: URL, method: 'POST' });
    expect(req.request.body).toEqual({
      name: 'Meeza card',
      code: 'MEEZA_CARD',
      isCash: true,
      requiresReferenceNumber: false,
      sortOrder: 2,
    });
    req.flush(
      { succeeded: false, message: 'A payment method with this code already exists.' },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();
    expect(drawer().querySelector('#pm-code-error')!.textContent).toContain('codeTaken');
  });

  for (const [message, key] of [
    ['Cannot change IsCash after use. Create a new payment method instead.', 'cashLocked'],
    ['This payment method has changed. Reload it before editing.', 'changed'],
    ['Something else.', 'failed'],
  ]) {
    it(`explains why an edit was refused: ${key}`, async () => {
      await open([method('CASH', 1)]);
      row(0).querySelectorAll<HTMLButtonElement>('.acts button')[2].click();
      await settle();
      await save();
      http
        .expectOne(`${URL}/cash`)
        .flush({ succeeded: false, message }, { status: 400, statusText: 'Bad Request' });
      await settle();
      expect(drawer().querySelector('.vd-banner--danger')!.textContent).toContain(`errors.${key}`);
      if (key === 'changed') await answer([method('CASH', 1)]);
    });
  }
});
