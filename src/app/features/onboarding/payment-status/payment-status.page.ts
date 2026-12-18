import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  LucideArrowRight,
  LucideCheck,
  LucideHourglass,
  LucideReceiptText,
  LucideRefreshCw,
  LucideSparkles,
  LucideX,
} from '@lucide/angular';
import {
  catchError,
  defer,
  EMPTY,
  filter,
  finalize,
  fromEvent,
  map,
  merge,
  Observable,
  of,
  repeat,
  startWith,
  Subject,
  switchMap,
  takeUntil,
  tap,
  timer,
} from 'rxjs';

import { AuthService } from '../../../core/services/identity/auth/auth.service';
import { TokenStoreService } from '../../../core/services/identity/token-store/token-store.service';
import { SubscriptionPaymentsService } from '../../../core/services/tenant/subscription-payments/subscription-payments.service';
import { OnboardingStage, StageOptions } from '../../../layouts/onboarding-layout/onboarding-stage';
import { VdButton } from '../../../shared/components/ui';
import { OnbHead } from '../components/onb-head/onb-head';
import { MiniStep, StepsMini } from '../components/steps-mini/steps-mini';
import { OnboardingDraft } from '../onboarding-draft';
import { PaymentStatus } from '../onboarding.models';
import {
  isPaidAndActive,
  nextPollDelay,
  PaymentSnapshot,
  TOKEN_REFRESH_MS,
  toPaymentStatus,
} from './payment-status';

/** The small progress list for each status (keys under onboarding.status.steps). */
const MINI: Record<PaymentStatus, MiniStep[]> = {
  waiting: [
    { key: 'created', state: 'done' },
    { key: 'back', state: 'done' },
    { key: 'waiting', state: 'now' },
    { key: 'activate', state: 'todo' },
  ],
  failed: [
    { key: 'created', state: 'done' },
    { key: 'notCompleted', state: 'todo' },
  ],
  activating: [
    { key: 'created', state: 'done' },
    { key: 'received', state: 'done' },
    { key: 'activating', state: 'now' },
  ],
  active: [
    { key: 'created', state: 'done' },
    { key: 'received', state: 'done' },
    { key: 'active', state: 'done' },
  ],
};

/** The shop beside the text, for each status. */
const SCENE: Record<PaymentStatus, StageOptions> = {
  waiting: { step: 3, caption: 'waiting', mood: 'wait', door: 'openingSoon' },
  failed: { step: 3, caption: 'failed', mood: 'off', door: 'closed' },
  activating: { step: 3, caption: 'activating', mood: 'light', door: 'openingSoon' },
  active: { step: 3, caption: 'active', mood: 'open', door: 'open', confetti: true },
};

/**
 * Where Paymob sends the owner back. Never shows success just because
 * the owner returned: it waits for the payment to be confirmed.
 *  - waiting:    hourglass, moving bar, "Check again"
 *  - failed:     "Payment wasn't completed" + Return to invoice
 *  - activating: payment confirmed, workspace being set up
 *  - active:     "You're open for business" + Set up my business
 */
@Component({
  selector: 'app-payment-status-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    OnbHead,
    StepsMini,
    LucideArrowRight,
    LucideCheck,
    LucideHourglass,
    LucideReceiptText,
    LucideRefreshCw,
    LucideSparkles,
    LucideX,
  ],
  templateUrl: './payment-status.page.html',
  styleUrl: './payment-status.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentStatusPage {
  protected readonly draft = inject(OnboardingDraft);
  private readonly stage = inject(OnboardingStage);
  private readonly payments = inject(SubscriptionPaymentsService);
  private readonly auth = inject(AuthService);
  private readonly tokens = inject(TokenStoreService);

  /** The "Check again" button: starts a fresh round of asking. */
  private readonly recheck$ = new Subject<void>();
  /** When the token was last refreshed here, so a slow "no" is retried every few seconds only. */
  private lastTokenRefreshAt = 0;

  // ---------- Set by your logic ----------
  protected readonly status = signal<PaymentStatus>('waiting');
  /** True while a "Check again" request is running. */
  protected readonly checking = signal(false);

  protected readonly mini = computed(() => MINI[this.status()]);

  constructor() {
    // The shop follows the status: blinking bulbs, lights off, lights on, open.
    effect(() => this.stage.show(SCENE[this.status()]));

    // Ask when the page opens, when "Check again" is pressed, and when the tab comes back to
    // the front. A hidden tab stops asking. A new round replaces the one still running.
    const tabShown$ = fromEvent(document, 'visibilitychange').pipe(filter(() => !document.hidden));
    const tabHidden$ = fromEvent(document, 'visibilitychange').pipe(filter(() => document.hidden));

    merge(this.recheck$, tabShown$)
      .pipe(
        startWith(undefined),
        switchMap(() => this.pollRound().pipe(takeUntil(tabHidden$))),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  protected checkAgain(): void {
    this.checking.set(true);
    this.lastTokenRefreshAt = 0;
    this.recheck$.next();
  }

  /**
   * One round of asking: read now, then again after a short wait, until the result is final
   * (failed or active) or two minutes have passed. Every read goes to the API, so the screen
   * is right on any instance and after any reload; nothing depends on a message arriving.
   */
  private pollRound(): Observable<void> {
    const startedAt = Date.now();

    return defer(() => this.read()).pipe(
      tap((snapshot) => {
        if (snapshot) this.status.set(toPaymentStatus(snapshot));
      }),
      repeat({
        delay: () => {
          const wait = nextPollDelay(Date.now() - startedAt, this.status());
          return wait === null ? EMPTY : timer(wait);
        },
      }),
      map(() => undefined),
    );
  }

  /**
   * One read of the status endpoint. When the invoice is paid and the business active but the
   * token still says "no access", the token is refreshed (at most every few seconds): the
   * business_access flag only changes in a new token. A failed read gives null and leaves the
   * screen as it is; the next round or "Check again" tries once more.
   */
  private read(): Observable<PaymentSnapshot | null> {
    return this.payments.getStatus().pipe(
      switchMap((status) => {
        const tokenBehind =
          isPaidAndActive(status) &&
          !this.tokens.businessAccess() &&
          Date.now() - this.lastTokenRefreshAt >= TOKEN_REFRESH_MS;

        if (!tokenBehind) return of(status);

        this.lastTokenRefreshAt = Date.now();
        return this.auth.refresh().pipe(map(() => status));
      }),
      map((status): PaymentSnapshot => ({ status, hasAccess: this.tokens.businessAccess() })),
      catchError(() => of(null)),
      finalize(() => this.checking.set(false)),
    );
  }
}
