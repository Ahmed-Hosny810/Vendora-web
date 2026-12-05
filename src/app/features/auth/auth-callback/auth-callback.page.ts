import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideCircleExclamationPoint } from '@lucide/angular';

import { landingRoute } from '../../../core/auth/landing-route';
import { LanguageService } from '../../../core/i18n';
import { AuthService } from '../../../core/services/identity/auth/auth.service';
import { TokenStoreService } from '../../../core/services/identity/token-store/token-store.service';
import { AuthPanel } from '../../../layouts/auth-layout/auth-panel';
import { LedState } from '../auth.models';
import { ReceiptPrinter, ReceiptStamp } from '../components/receipt-printer/receipt-printer';

/**
 * Where Identity sends the browser back after sign-in (?code=...&state=...).
 * Nobody types here: it swaps the code for tokens, then moves the user on.
 *  - signingIn: waiting for the token call
 *  - failed:    the link was used, expired, refused, or the account is not for this app
 */
@Component({
  selector: 'app-auth-callback-page',
  imports: [RouterLink, TranslocoDirective, ReceiptPrinter, LucideCircleExclamationPoint],
  templateUrl: './auth-callback.page.html',
  styleUrl: './auth-callback.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthCallbackPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly tokens = inject(TokenStoreService);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);

  protected readonly status = signal<'signingIn' | 'failed'>('signingIn');
  /** Why it failed: 'link' = the sign-in could not be completed, 'unsupported' = platform account. */
  protected readonly reason = signal<'link' | 'unsupported'>('link');

  protected readonly led = computed<LedState>(() => (this.status() === 'signingIn' ? 'wait' : 'err'));

  protected readonly printerTitle = computed(() => {
    this.language.lang();
    return this.transloco.translate(`auth.callback.${this.status()}Printer`);
  });

  protected readonly stamp = computed<ReceiptStamp | null>(() => {
    this.language.lang();
    if (this.status() !== 'failed') return null;
    const t = (key: string) => this.transloco.translate(`auth.callback.${key}`);
    return { word: t('void'), sub: t('voidSub'), tone: 'void', placement: 'corner' };
  });

  constructor() {
    inject(AuthPanel).show('signIn');
    this.complete();
  }

  private complete(): void {
    const query = this.route.snapshot.queryParamMap;
    const code = query.get('code');
    const state = query.get('state');

    // Identity answers with ?error=... when the sign-in was refused.
    if (query.get('error') || !code || !state) {
      this.fail('link');
      return;
    }

    this.auth
      .completeSignIn(code, state)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: () => this.moveOn(),
        error: () => this.fail('link'),
      });
  }

  private moveOn(): void {
    const claims = this.tokens.claims();
    const target = claims ? landingRoute(claims) : null;

    if (!target) {
      this.tokens.clear(); // platform staff do not use this app
      this.fail('unsupported');
      return;
    }

    // replaceUrl: the Back button must not return to a callback URL whose code is already used.
    void this.router.navigateByUrl(target, { replaceUrl: true });
  }

  private fail(reason: 'link' | 'unsupported'): void {
    this.reason.set(reason);
    this.status.set('failed');
  }
}
