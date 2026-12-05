import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { form, required, submit, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { LucideCircleExclamationPoint } from '@lucide/angular';

import { landingRoute } from '../../../core/auth/landing-route';
import { ROLES, Role } from '../../../core/models';
import { AuthService } from '../../../core/services/identity/auth/auth.service';
import { TokenStoreService } from '../../../core/services/identity/token-store/token-store.service';
import { VdButton, VdWordmark } from '../../../shared/components/ui';
import { PasswordInput, PasswordRules } from '../../../shared/components/app';
import { checkPassword } from '../../../shared/utils/password';

/**
 * First sign-in (/first-sign-in): an invited employee signed in with the
 * temporary details from their email and now chooses their own password.
 * Then they go to the area their role can use (cashiers → the POS).
 */
@Component({
  selector: 'app-first-sign-in-page',
  imports: [
    TranslocoDirective,
    VdButton,
    VdWordmark,
    PasswordInput,
    PasswordRules,
    LucideCircleExclamationPoint,
  ],
  templateUrl: './first-sign-in.page.html',
  styleUrl: './first-sign-in.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Outside the auth layout, so the page loads the auth texts itself.
  providers: [provideTranslocoScope('auth')],
})
export class FirstSignInPage {
  private readonly auth = inject(AuthService);
  private readonly tokens = inject(TokenStoreService);
  private readonly router = inject(Router);

  // ---------- From the signed-in user's ID token ----------
  protected readonly firstName = signal('');
  protected readonly businessName = signal('');
  protected readonly role = signal<Role>(ROLES.cashier);
  protected readonly status = signal<'idle' | 'saving' | 'failed'>('idle');

  protected readonly model = signal({ temp: '', password: '', confirm: '' });

  protected readonly passwordForm = form(this.model, (f) => {
    required(f.temp);
    required(f.password);
    validate(f.password, ({ value }) =>
      Object.values(checkPassword(value())).every(Boolean) ? null : { kind: 'rules' },
    );
    required(f.confirm);
    validate(f.confirm, ({ value, valueOf }) =>
      value() && value() !== valueOf(f.password) ? { kind: 'mismatch' } : null,
    );
  });

  /** Keys under auth.register.errors (same texts as sign-up and reset). */
  protected readonly errors = computed(() => {
    const shown = (field: { touched(): boolean; invalid(): boolean }) =>
      field.touched() && field.invalid();
    const temp = this.passwordForm.temp();
    const password = this.passwordForm.password();
    const confirm = this.passwordForm.confirm();
    return {
      temp: shown(temp) ? 'tempRequired' : null,
      password: shown(password)
        ? password.errors()[0]?.kind === 'required'
          ? 'passwordRequired'
          : 'passwordRules'
        : null,
      confirm: shown(confirm)
        ? confirm.errors()[0]?.kind === 'required'
          ? 'confirmRequired'
          : 'mismatch'
        : null,
    };
  });

  protected readonly checks = computed(() => checkPassword(this.model().password));
  protected readonly showRules = computed(() => this.errors().password === 'passwordRules');
  protected readonly saving = computed(() => this.status() === 'saving');

  /** Where they go next, for the line under the button. */
  protected readonly nextKey = computed(() =>
    this.role() === ROLES.cashier
      ? 'nextPos'
      : this.role() === ROLES.inventoryStaff
        ? 'nextStock'
        : 'nextOverview',
  );

  constructor() {
    const claims = this.tokens.claims();
    if (!claims) {
      void this.router.navigateByUrl('/sign-in', { replaceUrl: true });
      return;
    }
    // Already chose a password (opened the page again): send them on to their area.
    if (claims.must_change_password !== 'true') {
      void this.router.navigateByUrl(landingRoute(claims) ?? '/sign-in', { replaceUrl: true });
      return;
    }
    this.firstName.set(claims.given_name?.split(' ')[0] ?? '');
    const role = [claims.role ?? []].flat().find((r): r is Role => Object.values(ROLES).includes(r as Role));
    if (role) this.role.set(role);
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) return;
    await submit(this.passwordForm, async () => {
      const { temp, password, confirm } = this.model();
      this.status.set('saving');
      try {
        await firstValueFrom(
          this.auth.changeTempPassword({
            tempPassword: temp,
            newPassword: password,
            confirmNewPassword: confirm,
          }),
        );
        // The ID token still says must_change_password, so get fresh tokens, then route by them.
        await firstValueFrom(this.auth.refresh());
        const claims = this.tokens.claims();
        await this.router.navigateByUrl((claims && landingRoute(claims)) ?? '/sign-in', {
          replaceUrl: true,
        });
      } catch {
        this.status.set('failed');
      }
    });
  }
}
