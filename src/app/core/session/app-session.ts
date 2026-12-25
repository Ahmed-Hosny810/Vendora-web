import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, forkJoin, map, Observable, of, switchMap } from 'rxjs';

import { isManagerRole, Role, ROLES } from '../models';
import {
  AppNotification,
  BranchOption,
  SessionBusiness,
  SessionUser,
  SETUP_TASKS,
  SetupTask,
} from './session.models';
import { readSavedSetup, saveSetup } from './setup-storage';
import { BranchDto } from '../models/branch/branch.dto';
import { BranchesService } from '../services/branch/branches/branches.service';
import { CategoriesService } from '../services/catalog/categories/categories.service';
import { TaxRatesService } from '../services/catalog/tax-rates/tax-rates.service';
import { StockBalancesService } from '../services/inventory/stock-balances/stock-balances.service';
import { PosTerminalsService } from '../services/branch/pos-terminals/pos-terminals.service';
import { TokenStoreService } from '../services/identity/token-store/token-store.service';
import { CashierShiftsService } from '../services/sales/cashier-shifts/cashier-shifts.service';
import { PaymentMethodsService } from '../services/sales/payment-methods/payment-methods.service';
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
  private readonly stockApi = inject(StockBalancesService);
  private readonly paymentsApi = inject(PaymentMethodsService);
  private readonly shiftsApi = inject(CashierShiftsService);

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
  /** The branch list was asked for: from then on, no branchId means there is no active branch. */
  readonly branchesLoaded = signal(false);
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
   * main branch, then the first one. This needs the branch list on every load.
   *
   * Setup: a finished task stays finished, so the ones already known (saved in localStorage)
   * are not checked again. Only the open tasks cost a request, all sent together, and when all are
   * done nothing beyond the branch list is asked.
   */
  reloadWorkspace(): void {
    if (!this.isManager()) return;

    const tenantId = this.tokenService.tenantId();
    // Show what is already known straight away.
    const done = new Set<SetupTask>([...readSavedSetup(tenantId), ...this.setupDone()]);
    this.setupDone.set(done);

    const checks: Observable<SetupTask[]>[] = [this.loadBranches(done)];
    if (!done.has('catalog')) checks.push(this.catalogCheck());
    if (!done.has('stock')) checks.push(this.stockCheck());
    if (!done.has('payments')) checks.push(this.paymentsCheck());
    if (!done.has('shift')) checks.push(this.shiftCheck());
    if (!done.has('products') || !done.has('employees')) checks.push(this.usageCheck());

    forkJoin(checks).subscribe((results) => {
      // Added to the latest set: another reload may have finished in between.
      this.setupDone.update((latest) => new Set([...latest, ...results.flat()]));
      this.setupChecked.set(true);
      saveSetup(tenantId, this.setupDone());
    });
  }

  /** Fills the branch switcher, then tells which of the branch and terminal tasks are done. */
  private loadBranches(done: ReadonlySet<SetupTask>): Observable<SetupTask[]> {
    return this.branchesApi.list().pipe(
      switchMap((branches) => {
        const active = branches.filter((b) => b.status === 'Active');
        this.branches.set(active.map((b) => ({ id: b.id, name: b.nameEn })));
        if (!active.some((b) => b.id === this.branchId())) {
          this.branchId.set((active.find((b) => b.isMain) ?? active[0])?.id ?? null);
        }
        this.branchesLoaded.set(true);

        const found: SetupTask[] = branches.length > 0 ? ['branch'] : [];
        if (done.has('terminal') || active.length === 0) return of(found);
        return this.terminalCheck(active).pipe(map((terminal) => [...found, ...terminal]));
      }),
      // The shell keeps what it had; the next reload tries again.
      catchError(() => {
        this.branchesLoaded.set(true);
        return of([]);
      }),
    );
  }

  /** A terminal exists on an active branch. */
  private terminalCheck(active: BranchDto[]): Observable<SetupTask[]> {
    return forkJoin(active.map((b) => this.terminalsApi.listByBranch(b.id))).pipe(
      map((lists) => (lists.some((l) => l.length) ? ['terminal' as const] : [])),
      catchError(() => of([])),
    );
  }

  /**
   * "Prepare categories, units and tax rates": there is a category and a tax rate. Units are not
   * checked: the built-in units are always there.
   */
  private catalogCheck(): Observable<SetupTask[]> {
    return forkJoin({
      categories: this.categoriesApi.search(1, 1),
      taxRates: this.taxRatesApi.list(),
    }).pipe(
      map(({ categories, taxRates }) =>
        categories.totalCount > 0 && taxRates.length > 0 ? ['catalog' as const] : [],
      ),
      catchError(() => of([])),
    );
  }

  /** Something was counted, at any branch. */
  private stockCheck(): Observable<SetupTask[]> {
    return this.stockApi.search(1, 1).pipe(
      map((page) => (page.totalCount > 0 ? ['stock' as const] : [])),
      catchError(() => of([])),
    );
  }

  /** Cashiers can take at least one kind of payment. */
  private paymentsCheck(): Observable<SetupTask[]> {
    return this.paymentsApi.hasActive().pipe(
      map((found) => (found ? ['payments' as const] : [])),
      catchError(() => of([])),
    );
  }

  /** Someone opened a shift, at any branch. */
  private shiftCheck(): Observable<SetupTask[]> {
    return this.shiftsApi.hasAny().pipe(
      map((found) => (found ? ['shift' as const] : [])),
      catchError(() => of([])),
    );
  }

  /** Products and employees come from the business's usage counters. */
  private usageCheck(): Observable<SetupTask[]> {
    return this.tenants.getCurrent({ tenantUsageCounters: true }).pipe(
      map((tenant) => {
        const usage = tenant.tenantUsageCounters;
        const found: SetupTask[] = [];
        if (usage && usage.productCount > 0) found.push('products');
        if (usage && usage.cashierCount > 0) found.push('employees');
        return found;
      }),
      catchError(() => of([])),
    );
  }

  readonly notifications = signal<AppNotification[]>([]);
  readonly unreadCount = computed(() => this.notifications().filter((n) => n.unread).length);

  /** Setup checklist tasks already finished. */
  readonly setupDone = signal<ReadonlySet<SetupTask>>(new Set());
  /** The first check came back: before that, an empty setupDone means "not known yet". */
  readonly setupChecked = signal(false);
  readonly setupTotal = SETUP_TASKS.length;

  readonly role = computed(() => this.user()?.role ?? null);
  /** Owners and admins manage the business; cashiers and inventory staff don't. */
  readonly isManager = computed(() => isManagerRole(this.role()));
  /**
   * Who sees cost prices: everyone who manages the catalog, not cashiers. Only decides what the
   * screens show; the Catalog service itself leaves the cost out for the others.
   */
  readonly canViewCost = computed(
    () => this.isManager() || this.role() === ROLES.inventoryStaff,
  );
}
