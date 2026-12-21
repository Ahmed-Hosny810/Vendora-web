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
import { LucidePencil, LucidePlus, LucideScale } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import { UnitsService } from '../../../core/services/catalog/units/units.service';
import { AppSession } from '../../../core/session';

import { AppShell } from '../../../layouts/app-layout/app-shell';
import { LoadError, PageHead, SkeletonRows } from '../../../shared/components/app';
import { injectDrawer, ToastService, VdButton } from '../../../shared/components/ui';
import { toUnit, toUnitRequest } from '../../../shared/mappers/catalog';
import { isDuplicate } from '../catalog-errors';
import { CatalogSaveResult, Unit, UnitForm } from '../catalog.models';
import { CatalogTabs } from '../components/catalog-tabs/catalog-tabs';
import { UnitDrawer, UnitDrawerData } from '../components/unit-drawer/unit-drawer';

/**
 * Units (/units): how each product is counted (piece, meter, kilogram).
 * Add/Edit opens a side drawer.
 */
@Component({
  selector: 'app-units-page',
  imports: [
    TranslocoDirective,
    VdButton,
    PageHead,
    LoadError,
    SkeletonRows,
    CatalogTabs,
    LucidePencil,
    LucidePlus,
    LucideScale,
  ],
  templateUrl: './units.page.html',
  styleUrl: '../catalog-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/catalog/<lang>.json (keys start with "catalog.").
  providers: [provideTranslocoScope('catalog')],
})
export class UnitsPage {
  private readonly injector = inject(Injector);
  private readonly openDrawer = injectDrawer();

  private readonly api = inject(UnitsService);
  private readonly session = inject(AppSession);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly data = rxResource({ stream: () => this.api.listAll() });

  /** "ready" whenever there is data, so a refresh after a change doesn't flash the skeleton. */
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.hasValue() ? 'ready' : this.data.error() ? 'error' : 'loading',
  );
  protected readonly units = computed(() =>
    this.data.hasValue() ? this.data.value().map(toUnit) : [],
  );
  /** The one saved last: its row flashes once. */
  protected readonly newId = signal<string | null>(null);

  protected readonly rows = computed(() =>
    [...this.units()].sort((a, b) => a.name.localeCompare(b.name)),
  );

  constructor() {
    inject(AppShell).setPage({ key: 'nav.units' }, [
      { key: 'nav.products', link: '/products' },
      { key: 'nav.units' },
    ]);
    this.load();
  }

  protected load(): void {
    this.data.reload();
  }

  protected open(unit?: Unit): void {
    const data: UnitDrawerData = { unit, save: (value) => this.save(value, unit) };
    this.openDrawer<UnitForm, UnitDrawerData, UnitDrawer>(UnitDrawer, {
      data,
      injector: this.injector,
    });
  }

  /** Called by the drawer's Save. Return what happened; the drawer shows it. */
  protected async save(value: UnitForm, existing?: Unit): Promise<CatalogSaveResult> {
    const request = toUnitRequest(value);
    try {
      const id = existing
        ? await firstValueFrom(this.api.update(existing.id, request))
        : await firstValueFrom(this.api.create(request));
      this.newId.set(id);
      this.data.reload();
      this.toast.success(this.t('units.saved'));
      return 'saved';
    } catch (error) {
      // If products already use this unit, the API may refuse changing allowFractions: 'failed'.
      return isDuplicate(error) ? 'duplicate' : 'failed';
    }
  }

  private t(key: string): string {
    return this.transloco.translate('catalog.' + key);
  }
}
