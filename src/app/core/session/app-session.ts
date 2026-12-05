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

  readonly notifications = signal<AppNotification[]>([]);
  readonly unreadCount = computed(() => this.notifications().filter((n) => n.unread).length);

  /** Setup checklist tasks already finished. */
  readonly setupDone = signal<ReadonlySet<SetupTask>>(new Set());
  readonly setupTotal = SETUP_TASKS.length;

  readonly role = computed(() => this.user()?.role ?? null);
  /** Owners and admins manage the business; cashiers and inventory staff don't. */
  readonly isManager = computed(() => isManagerRole(this.role()));
}
