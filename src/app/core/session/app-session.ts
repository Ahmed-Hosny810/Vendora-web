import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';

import { isManagerRole, Role, ROLES } from '../models';
import {
  AppNotification,
  BranchOption,
  SessionBusiness,
  SessionUser,
  SETUP_TASKS,
  SetupTask,
} from './session.models';
import { BranchesService } from '../services/branch/branches/branches.service';
import { CategoriesService } from '../services/catalog/categories/categories.service';
import { TaxRatesService } from '../services/catalog/tax-rates/tax-rates.service';
import { PosTerminalsService } from '../services/branch/pos-terminals/pos-terminals.service';
import { TokenStoreService } from '../services/identity/token-store/token-store.service';
import { TenantsService } from '../services/tenant/tenants/tenants.service';

/**
 * Who is signed in and what they're working on: shared by the app shell
 * (sidebar, top bar) and every page inside it.
 *
 * All of it is filled by your logic.
 * TODO(you): load the user, business, branches and notifications after
 * sign-in (e.g. in a route resolver or an APP_INITIALIZER), and set them here.
 */

const ROLE_PRIORITY: Role[] = [ROLES.owner, ROLES.admin, ROLES.inventoryStaff, ROLES.cashier];

@Injectable({ providedIn: 'root' })
export class AppSession {
  private readonly tokenService = inject(TokenStoreService);
  private readonly branchesApi = inject(BranchesService);
  private readonly terminalsApi = inject(PosTerminalsService);
  private readonly tenants = inject(TenantsService);
  private readonly categoriesApi = inject(CategoriesService);
  private readonly taxRatesApi = inject(TaxRatesService);

  readonly user = computed<SessionUser | null>(() => {
    const claims = this.tokenService.claims();
    if (!claims) return null;

    const roles = [claims.role ?? []].flat();
    const role = ROLE_PRIORITY.find((r) => roles.includes(r));
    if (!role) return null;

    return { name: claims.given_name || claims.name, role };
  });

  readonly business = signal<SessionBusiness | null>(null);

  readonly branches = signal<BranchOption[]>([]);
  readonly branchId = signal<string | null>(null);
  readonly branch = computed(
    () => this.branches().find((branch) => branch.id === this.branchId()) ?? null,
  );

  /**
   * Loads what the shell shows about the business: the branch switcher and the setup checklist
   * (owners and admins; other roles can't read this data yet). Call it again after anything
   * that changes it: a branch or terminal added, renamed, activated, deactivated.
   *
   * Switcher: active branches; keeps the chosen branch while it is still active, otherwise the
   * main branch, then the first one.
   * Setup: only the tasks the backend can tell today are ticked (branch, terminal, catalog,
   * products, employees); the rest stay open until their services exist.
   */
  reloadWorkspace(): void {
    if (!this.isManager()) return;

    forkJoin({
      branches: this.branchesApi.list(),
      tenant: this.tenants.getCurrent({ tenantUsageCounters: true }),
      catalogReady: this.isCatalogReady(),
    })
      .pipe(
        switchMap(({ branches, tenant, catalogReady }) => {
          const active = branches.filter((b) => b.status === 'Active');
          const terminals$ = active.length
            ? forkJoin(active.map((b) => this.terminalsApi.listByBranch(b.id)))
            : of([]);
          return terminals$.pipe(
            map((lists) => ({
              branches,
              active,
              tenant,
              catalogReady,
              hasTerminal: lists.some((l) => l.length),
            })),
          );
        }),
      )
      .subscribe({
        next: ({ branches, active, tenant, catalogReady, hasTerminal }) => {
          this.branches.set(active.map((b) => ({ id: b.id, name: b.nameEn })));
          if (!active.some((b) => b.id === this.branchId())) {
            this.branchId.set((active.find((b) => b.isMain) ?? active[0])?.id ?? null);
          }

          const usage = tenant.tenantUsageCounters;
          const done = new Set<SetupTask>();
          if (branches.length > 0) done.add('branch');
          if (hasTerminal) done.add('terminal');
          if (catalogReady) done.add('catalog');
          if (usage && usage.productCount > 0) done.add('products');
          if (usage && usage.cashierCount > 0) done.add('employees');
          this.setupDone.set(done);
        },
        // The shell keeps what it had; the next reload tries again.
        error: () => undefined,
      });
  }

  /**
   * "Prepare categories, units and tax rates": there is a category and a tax rate. Units are not
   * checked: the built-in units are always there. A failed call counts as "not yet".
   */
  private isCatalogReady() {
    return forkJoin({
      categories: this.categoriesApi.search(1, 1),
      taxRates: this.taxRatesApi.list(),
    }).pipe(
      map(({ categories, taxRates }) => categories.totalCount > 0 && taxRates.length > 0),
      catchError(() => of(false)),
    );
  }

  readonly notifications = signal<AppNotification[]>([]);
  readonly unreadCount = computed(() => this.notifications().filter((n) => n.unread).length);

  /** Setup checklist tasks already finished. */
  readonly setupDone = signal<ReadonlySet<SetupTask>>(new Set());
  readonly setupTotal = SETUP_TASKS.length;

  readonly role = computed(() => this.user()?.role ?? null);
  /** Owners and admins manage the business; cashiers and inventory staff don't. */
  readonly isManager = computed(() => isManagerRole(this.role()));
}
