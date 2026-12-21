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
import { Router } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideFolder, LucidePencil, LucidePlus } from '@lucide/angular';
import { firstValueFrom, Observable } from 'rxjs';

import { CategoriesService } from '../../../core/services/catalog/categories/categories.service';
import { AppSession } from '../../../core/session';

import { AppShell } from '../../../layouts/app-layout/app-shell';
import { LoadError, PageHead, SkeletonRows } from '../../../shared/components/app';
import { injectDrawer, ToastService, VdButton } from '../../../shared/components/ui';
import { toCategory, toCategoryRequest } from '../../../shared/mappers/catalog';
import { isDuplicate } from '../catalog-errors';
import { CatalogSaveResult, Category, CategoryForm } from '../catalog.models';
import { CatalogTabs } from '../components/catalog-tabs/catalog-tabs';
import {
  CategoryDrawer,
  CategoryDrawerData,
  CategoryDrawerResult,
} from '../components/category-drawer/category-drawer';

/**
 * Categories (/categories): how products are grouped on the POS.
 * Add/Edit opens a side drawer.
 */
@Component({
  selector: 'app-categories-page',
  imports: [
    TranslocoDirective,
    VdButton,
    PageHead,
    LoadError,
    SkeletonRows,
    CatalogTabs,
    LucideFolder,
    LucidePencil,
    LucidePlus,
  ],
  templateUrl: './categories.page.html',
  styleUrl: './categories.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/catalog/<lang>.json (keys start with "catalog.").
  providers: [provideTranslocoScope('catalog')],
})
export class CategoriesPage {
  private readonly injector = inject(Injector);
  private readonly openDrawer = injectDrawer();

  private readonly api = inject(CategoriesService);
  private readonly session = inject(AppSession);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly data = rxResource({ stream: () => this.api.listAll() });

  /** "ready" whenever there is data, so a refresh after a change doesn't flash the skeleton. */
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.hasValue() ? 'ready' : this.data.error() ? 'error' : 'loading',
  );
  protected readonly categories = computed(() =>
    this.data.hasValue() ? this.data.value().map(toCategory) : [],
  );
  /** The one saved last: its row flashes once. */
  protected readonly newId = signal<string | null>(null);

  /**
   * Like a tree: each top-level category, then its children right under it.
   * Siblings: lowest sort order first, then by name.
   */
  protected readonly rows = computed(() => {
    const all = this.categories();
    const byId = new Map(all.map((c) => [c.id, c]));
    const order = (a: Category, b: Category) =>
      a.sortOrder - b.sortOrder || a.nameEn.localeCompare(b.nameEn);
    const rows: (Category & { parentName: string; depth: number })[] = [];
    const visit = (parentId: string | null, depth: number) => {
      for (const c of all.filter((x) => (x.parentId ?? null) === parentId).sort(order)) {
        rows.push({
          ...c,
          parentName: c.parentId ? (byId.get(c.parentId)?.nameEn ?? '') : '',
          depth,
        });
        if (depth < 5) visit(c.id, depth + 1);
      }
    };
    visit(null, 0);
    // Children whose parent isn't in the list still show, at the end.
    const shown = new Set(rows.map((r) => r.id));
    for (const c of all.filter((x) => !shown.has(x.id)).sort(order)) {
      rows.push({ ...c, parentName: byId.get(c.parentId ?? '')?.nameEn ?? '', depth: 0 });
    }
    return rows;
  });

  constructor() {
    inject(AppShell).setPage({ key: 'nav.categories' }, [
      { key: 'nav.products', link: '/products' },
      { key: 'nav.categories' },
    ]);
    this.load();
  }

  protected load(): void {
    this.data.reload();
  }

  protected open(category?: Category): void {
    const list = this.categories();
    const data: CategoryDrawerData = {
      categories: list,
      category,
      nextSortOrder: list.length ? Math.max(...list.map((c) => c.sortOrder)) + 1 : 0,
      save: (value) => this.save(value, category),
    };
    this.openDrawer<CategoryDrawerResult, CategoryDrawerData, CategoryDrawer>(CategoryDrawer, {
      data,
      injector: this.injector,
    }).closed.subscribe((result) => {
      if (result?.addProduct) {
        void this.router.navigate(['/products/new'], { queryParams: { category: this.newId() } });
      }
    });
  }

  /** Called by the drawer's Save. Return what happened; the drawer shows it. */
  protected async save(value: CategoryForm, existing?: Category): Promise<CatalogSaveResult> {
    const request = toCategoryRequest(value);
    try {
      const id = existing
        ? await firstValueFrom(this.api.update(existing.id, request))
        : await firstValueFrom(this.api.create(request));
      this.newId.set(id);
      this.data.reload();
      this.session.reloadWorkspace();
      this.toast.success(this.t('categories.saved'));
      return 'saved';
    } catch (error) {
      return isDuplicate(error) ? 'duplicate' : 'failed';
    }
  }

  protected toggleActive(category: Category): void {
    this.change(category.active ? this.api.deactivate(category.id) : this.api.activate(category.id));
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
