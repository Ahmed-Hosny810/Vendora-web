import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppSession } from '../../../app/core/session';
import { TransferNewPage } from '../../../app/features/transfers/transfer-new/transfer-new.page';
import { AppShell } from '../../../app/layouts/app-layout/app-shell';

const URL = '/api/v1/StockTransfers';

const stock = (id: string, extra: object = {}) => ({
  id,
  branchId: 'b-1',
  productId: 'p-' + id,
  productVariantId: null,
  productNameEn: id,
  variantName: null,
  sku: null,
  unitSymbol: 'pc',
  isDecimalAllowed: false,
  quantityOnHand: 12,
  quantityReserved: 2,
  lowStockThreshold: 0,
  rowVersion: 'A',
  createdAt: '2026-12-22T10:00:00',
  ...extra,
});

describe('TransferNewPage', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<TransferNewPage>;
  let el: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  async function open(branches = ['b-1', 'b-2']): Promise<void> {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} } })],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        AppShell,
        {
          provide: AppSession,
          useValue: {
            branchId: signal('b-1'),
            branches: signal(branches.map((id) => ({ id, name: id }))),
            branchesLoaded: signal(true),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(TransferNewPage);
    el = fixture.nativeElement;
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }

  async function answerStock(rows: object[], branchId = 'b-1'): Promise<void> {
    const req = http.expectOne((r) => r.url === '/api/v1/StockBalances');
    expect(req.request.params.get('parameter.filter.branchId')).toBe(branchId);
    req.flush({
      succeeded: true,
      data: rows,
      pageNumber: 1,
      pageSize: 8,
      totalCount: rows.length,
    });
    await settle();
  }

  async function choose(id: string, value: string): Promise<void> {
    const field = el.querySelector<HTMLSelectElement>(id)!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
  }

  async function save(): Promise<void> {
    el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
  }

  const matches = () => [...el.querySelectorAll<HTMLButtonElement>('.match')];
  const errors = () =>
    [...el.querySelectorAll('.vd-field__error')].map((e) => e.textContent!.trim().split('.').at(-1));

  afterEach(() => http.verify());

  it('picks from the source branch’s stock, checks it, then saves and asks for approval', async () => {
    await open();
    await answerStock([stock('Cola'), stock('Empty', { quantityOnHand: 2 })]);
    expect(matches()[1].disabled).toBe(true); // all of it is held for sales

    await save();
    expect(errors()).toEqual(['toId', 'noLines']);

    await choose('#tr-toId', 'b-1');
    await save();
    expect(errors()).toContain('same');
    await choose('#tr-toId', 'b-2');

    matches()[0].click();
    await settle();
    expect(matches().length).toBe(1); // it moved to the picked items
    await choose('#tr-q-0', '11');
    await save();
    expect(errors()).toEqual(['tooMany']);
    await choose('#tr-q-0', '2.5');
    await save();
    expect(errors()).toEqual(['whole']);

    await choose('#tr-q-0', '10');
    await save();
    const created = http.expectOne({ url: URL, method: 'POST' });
    expect(created.request.body).toEqual({
      fromBranchId: 'b-1',
      toBranchId: 'b-2',
      items: [{ productId: 'p-Cola', productVariantId: null, quantity: 10 }],
    });
    created.flush({ succeeded: true, data: 't-1' });
    await settle();
    http.expectOne(`${URL}/t-1`).flush({ succeeded: true, data: { rowVersion: 'V1' } });
    await settle();
    const asked = http.expectOne(`${URL}/request`);
    expect(asked.request.body).toEqual({ transferId: 't-1', rowVersion: 'V1' });
    asked.flush({ succeeded: true, data: 't-1' });
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/transfers', 't-1']);
  });

  it('opens the saved draft when asking for approval fails, instead of saving twice', async () => {
    await open();
    await answerStock([stock('Cola')]);
    await choose('#tr-toId', 'b-2');
    matches()[0].click();
    await settle();
    await save();
    http.expectOne({ url: URL, method: 'POST' }).flush({ succeeded: true, data: 't-1' });
    await settle();
    http.expectOne(`${URL}/t-1`).flush(null, { status: 500, statusText: 'Error' });
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/transfers', 't-1']);
  });

  it('drops the picked items when the source branch changes', async () => {
    await open(['b-1', 'b-2', 'b-3']);
    await answerStock([stock('Cola')]);
    matches()[0].click();
    await settle();
    expect(el.querySelectorAll('.line').length).toBe(1);
    await choose('#tr-fromId', 'b-3');
    await answerStock([stock('Rice')], 'b-3');
    expect(el.querySelectorAll('.line').length).toBe(0);
    expect(matches()[0].textContent).toContain('Rice');
  });

  it('explains that a transfer needs two branches', async () => {
    await open(['b-1']);
    await answerStock([]);
    expect(el.querySelector('form')).toBeNull();
    expect(el.querySelector('.vd-empty a')!.getAttribute('href')).toBe('/branches');
  });
});
