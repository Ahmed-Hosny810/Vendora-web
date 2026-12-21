import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucidePencil, LucidePercent, LucidePlus } from '@lucide/angular';
import { firstValueFrom, Observable } from 'rxjs';

import { TaxRatesService } from '../../../core/services/catalog/tax-rates/tax-rates.service';
import { AppSession } from '../../../core/session';

import { AppShell } from '../../../layouts/app-layout/app-shell';
import { LoadError, PageHead, SkeletonRows } from '../../../shared/components/app';
import { injectDrawer, ToastService, VdButton } from '../../../shared/components/ui';
import { toTaxRate, toTaxRateRequest } from '../../../shared/mappers/catalog';
import { isDuplicate } from '../catalog-errors';
import { CatalogSaveResult, TaxRate, TaxRateForm } from '../catalog.models';
import { CatalogTabs } from '../components/catalog-tabs/catalog-tabs';
import { TaxRateDrawer, TaxRateDrawerData } from '../components/tax-rate-drawer/tax-rate-drawer';

/**
 * Tax rates (/tax-rates): the rates the business is registered for.
 * Vendora doesn't suggest any. One rate is the default for new products.
 */
@Component({
  selector: 'app-tax-rates-page',
  imports: [
    TranslocoDirective,
    VdButton,
    PageHead,
    LoadError,
    SkeletonRows,
    CatalogTabs,
    LucidePencil,
    LucidePercent,
    LucidePlus,
  ],
  templateUrl: './tax-rates.page.html',
  styleUrl: './tax-rates.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/catalog/<lang>.json (keys start with "catalog.").
  providers: [provideTranslocoScope('catalog')],
})
export class TaxRatesPage {
  private readonly injector = inject(Injector);
  private readonly openDrawer = injectDrawer();

  private readonly api = inject(TaxRatesService);
  private readonly session = inject(AppSession);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly data = rxResource({ stream: () => this.api.list() });

  /** "ready" whenever there is data, so a refresh after a change doesn't flash the skeleton. */
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.hasValue() ? 'ready' : this.data.error() ? 'error' : 'loading',
  );
  protected readonly taxRates = computed(() =>
    this.data.hasValue() ? this.data.value().map(toTaxRate) : [],
  );
  /** The one saved last: its row flashes once. */
  protected readonly newId = signal<string | null>(null);

  /** Default first, then highest rate first. */
  protected readonly rows = computed(() =>
    [...this.taxRates()].sort(
      (a, b) => Number(b.isDefault) - Number(a.isDefault) || b.rate - a.rate,
    ),
  );

  constructor() {
    inject(AppShell).setPage({ key: 'nav.taxRates' }, [
      { key: 'nav.products', link: '/products' },
      { key: 'nav.taxRates' },
    ]);
    this.load();
  }

  protected load(): void {
    this.data.reload();
  }

  /** "14.00%" */
  protected percent(rate: number): string {
    return (
      rate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
    );
  }

  protected open(taxRate?: TaxRate): void {
    const data: TaxRateDrawerData = {
      taxRate,
      currentDefault: this.taxRates().find((r) => r.isDefault)?.name ?? null,
      save: (value) => this.save(value, taxRate),
    };
    this.openDrawer<TaxRateForm, TaxRateDrawerData, TaxRateDrawer>(TaxRateDrawer, {
      data,
      injector: this.injector,
    });
  }

  /** Called by the drawer's Save. Return what happened; the drawer shows it. */
  protected async save(value: TaxRateForm, existing?: TaxRate): Promise<CatalogSaveResult> {
    const request = toTaxRateRequest(value);
    try {
      const id = existing
        ? await firstValueFrom(this.api.update(existing.id, request))
        : await firstValueFrom(this.api.create(request));
      this.newId.set(id);
      // Saving a default rate unmarks the old one on the server: reload to show both changes.
      this.data.reload();
      this.session.reloadWorkspace();
      this.toast.success(this.t('taxRates.saved'));
      return 'saved';
    } catch (error) {
      return isDuplicate(error) ? 'duplicate' : 'failed';
    }
  }

  protected toggleActive(rate: TaxRate): void {
    this.change(rate.active ? this.api.deactivate(rate.id) : this.api.activate(rate.id));
  }

  /** Runs a change on one row, then refreshes the list and the setup checklist. */
  private change(request$: Observable<unknown>): void {
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.data.reload();
        this.session.reloadWorkspace();
        this.toast.success(this.t('changed'));
      },
      error: () => this.toast.error(this.t('actionFailed')),
    });
  }

  private t(key: string): string {
    return this.transloco.translate('catalog.' + key);
  }
}
