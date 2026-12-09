import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { LucideArrowRight, LucideChevronDown, LucideLogOut } from '@lucide/angular';

import { landingRoute } from '../../../../core/auth/landing-route';
import { ROLES } from '../../../../core/models';
import { AuthService } from '../../../../core/services/identity/auth/auth.service';
import { TokenStoreService } from '../../../../core/services/identity/token-store/token-store.service';
import { VdButton } from '../../../../shared/components/ui';

/** What the signed-in person can do next, decided from their token. */
type AccountState = 'ready' | 'setup' | 'password' | 'paused' | 'platform';

/** The first role found wins, so someone who is both owner and cashier shows as owner. */
const ROLE_ORDER = [ROLES.owner, ROLES.admin, ROLES.inventoryStaff, ROLES.cashier] as const;

/**
 * Replaces "Sign in" and "Get started" in the public header once someone is signed in: a
 * round avatar that opens a small card with who they are, the state of their account, a button
 * into their workspace, and Sign out. Reads everything from the token; no request is made.
 */
@Component({
  selector: 'app-site-account',
  imports: [RouterLink, TranslocoDirective, VdButton, LucideArrowRight, LucideChevronDown, LucideLogOut],
  templateUrl: './site-account.html',
  styleUrl: './site-account.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'closeOnOutsideClick($event)',
    '(document:keydown.escape)': 'close(true)',
  },
})
export class SiteAccount {
  private readonly tokens = inject(TokenStoreService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');

  protected readonly open = signal(false);

  private readonly claims = this.tokens.claims;

  protected readonly name = computed(() => {
    const c = this.claims();
    return (c?.given_name || c?.name || c?.email || '').trim();
  });
  protected readonly email = computed(() => this.claims()?.email ?? '');
  protected readonly letters = computed(() => initials(this.name()));
  protected readonly firstName = computed(() => this.name().split(/\s+/)[0] ?? '');

  /** The person's main role (used as the translation key of its label), or null. */
  protected readonly role = computed(() => {
    const roles = [this.claims()?.role ?? []].flat();
    return ROLE_ORDER.find((role) => roles.includes(role)) ?? null;
  });

  protected readonly state = computed<AccountState>(() => {
    const c = this.claims();
    if (!c || landingRoute(c) === null) return 'platform';
    if (c.must_change_password === 'true') return 'password';
    if (c.user_type === 'PendingTenant') return 'setup';
    return c.business_access === 'false' ? 'paused' : 'ready';
  });

  /**
   * Which wording to show. A paused subscription reads differently for the owner, who can fix
   * it in billing, than for everyone else, who can only be told.
   */
  protected readonly copyKey = computed(() => {
    const state = this.state();
    if (state !== 'paused') return state;
    return this.role() === ROLES.owner ? 'pausedOwner' : 'pausedOther';
  });

  /** Where the main button goes; null when this app is not for the account. */
  protected readonly destination = computed(() => {
    const c = this.claims();
    return c ? landingRoute(c) : null;
  });

  /** A dot on the avatar when something needs the person's attention. */
  protected readonly needsAttention = computed(
    () => this.state() !== 'ready' && this.state() !== 'platform',
  );

  protected toggle(): void {
    this.open.update((value) => !value);
  }

  /** `returnFocus`: after Escape, put the keyboard back on the avatar. */
  protected close(returnFocus = false): void {
    if (!this.open()) return;
    this.open.set(false);
    if (returnFocus) this.trigger().nativeElement.focus();
  }

  protected closeOnOutsideClick(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  protected signOut(): void {
    this.open.set(false);
    this.auth.logout().subscribe(() => void this.router.navigateByUrl('/sign-in'));
  }
}

/** "Mariam Adel" gives "MA"; one word gives its first letter; nothing gives "?". */
function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const letters = parts.length === 1 ? [parts[0]] : [parts[0], parts[parts.length - 1]];
  return letters.map((part) => Array.from(part)[0]).join('').toUpperCase();
}
