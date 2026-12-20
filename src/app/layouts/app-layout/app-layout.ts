import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { filter } from 'rxjs';

import { AppLang, LanguageService } from '../../core/i18n';
import { AppNotification, AppSession } from '../../core/session';
import { AppShell } from './app-shell';
import { AppSidebar } from './components/app-sidebar/app-sidebar';
import { AppTopbar } from './components/app-topbar/app-topbar';
import { AuthService } from '../../core/services/identity/auth/auth.service';

/**
 * Frame for every signed-in business page: dark sidebar on the start side,
 * top bar, and the page below it. On phones the sidebar becomes a drawer
 * opened from the menu button.
 */
@Component({
  selector: 'app-app-layout',
  imports: [RouterOutlet, TranslocoDirective, AppSidebar, AppTopbar],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    AppShell,
    // Loads public/i18n/shell/<lang>.json: keys start with "shell.".
    provideTranslocoScope('shell'),
  ],
  host: {
    '(document:keydown.escape)': 'shell.navOpen.set(false)',
  },
})
export class AppLayout {
  private readonly language = inject(LanguageService);
  protected readonly session = inject(AppSession);
  protected readonly shell = inject(AppShell);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly lang = this.language.lang;

  /** The setup box in the sidebar: managers only, hidden once everything is done. */
  protected readonly setupDone = computed(() => {
    const done = this.session.setupDone().size;
    return this.session.isManager() && done < this.session.setupTotal ? done : null;
  });

  constructor() {
    // Close the phone drawer after moving to another page.
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.shell.navOpen.set(false));

    // The branch switcher and the setup checklist.
    this.session.reloadWorkspace();

    // While the drawer is open, the page behind it doesn't scroll.
    const body = inject(DOCUMENT).body;
    effect(() => (body.style.overflow = this.shell.navOpen() ? 'hidden' : ''));
  }

  // ---------- top bar actions ----------
  protected changeLanguage(lang: AppLang): void {
    void this.language.use(lang);
  }

  protected changeBranch(id: string): void {
    // The pages that depend on the branch (stock, shifts, sales) read session.branch() when they exist.
    this.session.branchId.set(id);
  }

  protected openProfile(): void {
    // TODO(you): go to /settings/account (the My account tab).
  }

  protected openChangePassword(): void {
    // TODO(you): go to /settings/password (the Password tab).
  }

  protected signOut(): void {
    this.auth.logout().subscribe(() => void this.router.navigateByUrl('/sign-in'));
  }

  protected markAllRead(): void {
    // TODO(you): tell the API, then mark them read in this.session.notifications.
  }

  protected openNotification(notification: AppNotification): void {
    // TODO(you): mark it read, then open the record it's about (if any).
    void notification;
  }

  protected seeAllNotifications(): void {
    // TODO(you): go to /notifications.
  }
}
