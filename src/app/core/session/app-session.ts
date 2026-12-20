import { computed, inject, Injectable, signal } from '@angular/core';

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
import { TokenStoreService } from '../services/identity/token-store/token-store.service';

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
   * Loads the branch list for the switcher (owners and admins; other roles can't read it yet).
   * Call it again after a branch is added, renamed, activated or deactivated. Keeps the chosen
   * branch while it is still active; otherwise picks the main branch, then the first one.
   */
  loadBranches(): void {
    if (!this.isManager()) return;
    this.branchesApi.list().subscribe({
      next: (list) => {
        const active = list.filter((b) => b.status === 'Active');
        this.branches.set(active.map((b) => ({ id: b.id, name: b.nameEn })));
        if (!active.some((b) => b.id === this.branchId())) {
          this.branchId.set((active.find((b) => b.isMain) ?? active[0])?.id ?? null);
        }
      },
      // The switcher keeps what it had; the next load tries again.
      error: () => undefined,
    });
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
