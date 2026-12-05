import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { form, FormField, pattern, required, submit, validate } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideCircleExclamationPoint } from '@lucide/angular';

import { LanguageService } from '../../../core/i18n';
import { AuthService } from '../../../core/services/identity/auth/auth.service';
import { SignupPlanService } from '../../../core/services/identity/signup-plan/signup-plan.service';
import { ApiError } from '../../../shared/models/ApiError';
import { ToastService } from '../../../shared/components/ui';
import { AuthPanel } from '../../../layouts/auth-layout/auth-panel';
import { SITE_LINKS } from '../../../layouts/public-layout/site-links';
import { PasswordInput, PasswordRules } from '../../../shared/components/app';
import { checkPassword } from '../../../shared/utils/password';
import {
  EMAIL_PATTERN,
  ExternalProvider,
  LedState,
  RegisterStatus,
} from '../auth.models';
import { ReceiptPrinter, ReceiptStamp } from '../components/receipt-printer/receipt-printer';
import { SocialButtons } from '../components/social-buttons/social-buttons';
import { registerConflicts } from './register-errors';

/**
 * Create account: the form prints out as a receipt.
 *
 * The page draws whatever `status` says (see RegisterStatus). Your logic
 * (the TODOs below) calls the API and sets `status`, `usernameTaken`
 * and `emailTaken`.
 */
@Component({
  selector: 'app-register-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    FormField,
    ReceiptPrinter,
    PasswordInput,
    PasswordRules,
    SocialButtons,
    LucideCircleExclamationPoint,
  ],
  templateUrl: './register.page.html',
  styleUrl: './register.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterPage {
  private readonly panel = inject(AuthPanel);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly signupPlan = inject(SignupPlanService);
  private readonly toast = inject(ToastService);

  // ---------- Form ----------
  protected readonly model = signal({
    name: '',
    username: '',
    email: '',
    password: '',
    confirm: '',
  });

  protected readonly registerForm = form(this.model, (f) => {
    required(f.name);
    required(f.username);
    required(f.email);
    // Like name@example.com: something @ something . something
    pattern(f.email, EMAIL_PATTERN);
    required(f.password);
    // All four rules must pass (see checkPassword in shared/utils/password.ts).
    validate(f.password, ({ value }) => {
      const checks = checkPassword(value());
      return Object.values(checks).every(Boolean) ? null : { kind: 'rules' };
    });
    required(f.confirm);
    validate(f.confirm, ({ value, valueOf }) =>
      value() && value() !== valueOf(f.password) ? { kind: 'mismatch' } : null,
    );
  });

  // ---------- Set by your logic when the server says so ----------
  protected readonly status = signal<RegisterStatus>('idle');
  /** The server says this username is already used. */
  protected readonly usernameTaken = signal(false);
  /** The server says this email already has an account. */
  protected readonly emailTaken = signal(false);

  /**
   * Translation key of each field's error, or null.
   * Server errors win; rule errors show after the field is touched.
   */
  protected readonly errors = computed(() => {
    const f = this.registerForm;
    const shown = (field: { touched(): boolean; invalid(): boolean }) =>
      field.touched() && field.invalid();
    const firstKind = (field: { errors(): readonly { kind: string }[] }) => field.errors()[0]?.kind;

    return {
      name: shown(f.name()) ? 'nameRequired' : null,
      username: this.usernameTaken()
        ? 'usernameTaken'
        : shown(f.username())
          ? 'usernameRequired'
          : null,
      email: this.emailTaken()
        ? 'emailTaken'
        : shown(f.email())
          ? firstKind(f.email()) === 'required'
            ? 'emailRequired'
            : 'emailInvalid'
          : null,
      password: shown(f.password())
        ? firstKind(f.password()) === 'required'
          ? 'passwordRequired'
          : 'passwordRules'
        : null,
      confirm: shown(f.confirm())
        ? firstKind(f.confirm()) === 'required'
          ? 'confirmRequired'
          : 'mismatch'
        : null,
    };
  });

  /** Which password rules pass right now (for the red rules box). */
  protected readonly checks = computed(() => checkPassword(this.model().password));
  protected readonly showRules = computed(() => this.errors().password === 'passwordRules');

  // ---------- Derived UI ----------
  protected readonly busy = computed(() => this.status() === 'submitting');
  protected readonly done = computed(() => this.status() === 'success');
  protected readonly termsUrl = SITE_LINKS.terms;
  protected readonly privacyUrl = SITE_LINKS.privacy;

  protected readonly led = computed<LedState>(() => {
    if (this.done()) return 'ok';
    if (this.busy()) return 'wait';
    return Object.values(this.errors()).some(Boolean) ? 'err' : 'wait';
  });

  /** Text on the printer. */
  protected readonly printerTitle = computed(() => {
    this.language.lang(); // re-run when the language changes
    const key = this.done() ? 'approved' : this.busy() ? 'sending' : 'printing';
    return this.transloco.translate(`auth.register.${key}`);
  });

  protected readonly stamp = computed<ReceiptStamp | null>(() => {
    this.language.lang();
    if (!this.done()) return null;
    return {
      word: this.transloco.translate('auth.register.stampWord'),
      sub: this.transloco.translate('auth.register.stampSub'),
    };
  });

  constructor() {
    this.panel.show('register');

    // /sign-up?plan=<code> comes from the home page; keep it until onboarding.
    this.signupPlan.set(this.route.snapshot.queryParamMap.get('plan'));

    // When the user changes the username/email, the server's "taken" no longer applies.
    effect(() => {
      this.model().username;
      this.usernameTaken.set(false);
    });
    effect(() => {
      this.model().email;
      this.emailTaken.set(false);
    });
  }

  // ---------- Actions ----------

  /** submit() marks every field touched (so errors show), then runs only if valid. */
  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy() || this.done()) return;

    await submit(this.registerForm, async () => {
      const { name, username, email, password, confirm } = this.model();
      this.status.set('submitting');
      try {
        await firstValueFrom(
          this.auth.register({
            userName: username.trim(),
            email: email.trim(),
            fullName: name.trim(),
            password,
            confirmPassword: confirm,
          }),
        );
        this.status.set('success');
      } catch (error) {
        const message = error instanceof ApiError ? error.message : '';
        const conflicts = registerConflicts(message);
        this.usernameTaken.set(conflicts.username);
        this.emailTaken.set(conflicts.email);
        this.status.set('idle');
        // Not a field problem (validation, network, ...): show what the server said.
        if (!conflicts.username && !conflicts.email) {
          this.toast.error(message || this.transloco.translate('auth.register.errors.failed'));
        }
      }
    });
  }

  /** "Check your email" button, shown after success. */
  protected continueAfterSuccess(): void {
    void this.router.navigate(['/check-email'], { state: { email: this.model().email.trim() } });
  }

  /** Google or Facebook pressed. */
  protected continueWith(provider: ExternalProvider): void {
    // TODO(you): start the external sign-up with this provider.
    void provider;
  }
}
