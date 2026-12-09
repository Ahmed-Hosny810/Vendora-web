import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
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
  finalize,
  forkJoin,
  map,
  merge,
  Observable,
  of,
  Subject,
  switchMap,
  timer,
} from 'rxjs';

import { AuthService } from '../../../core/services/identity/auth/auth.service';
import { TokenStoreService } from '../../../core/services/identity/token-store/token-store.service';
import { BillingHubService } from '../../../core/services/tenant/billing-hub/billing-hub.service';
import { SubscriptionInvoicesService } from '../../../core/services/tenant/subscription-invoices/subscription-invoices.service';
import { SubscriptionPaymentsService } from '../../../core/services/tenant/subscription-payments/subscription-payments.service';
import { TenantsService } from '../../../core/services/tenant/tenants/tenants.service';
import { OnboardingStage, StageOptions } from '../../../layouts/onboarding-layout/onboarding-stage';
import { VdButton } from '../../../shared/components/ui';
import { OnbHead } from '../components/onb-head/onb-head';
import { MiniStep, StepsMini } from '../components/steps-mini/steps-mini';
import { OnboardingDraft } from '../onboarding-draft';
import { PaymentStatus } from '../onboarding.models';
import { isWaitingForToken, PaymentSnapshot, toPaymentStatus } from './payment-status';

/** The token's access flag can lag the payment by about 30 s (Identity caches a "no"). */
const TOKEN_RETRY_MS = 5000;
const TOKEN_RETRY_MAX = 10;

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
  private readonly destroyRef = inject(DestroyRef);
  private readonly hub = inject(BillingHubService);
  private readonly invoices = inject(SubscriptionInvoicesService);
  private readonly payments = inject(SubscriptionPaymentsService);
  private readonly tenants = inject(TenantsService);
  private readonly auth = inject(AuthService);
  private readonly tokens = inject(TokenStoreService);

  /** Asks the page to read the state again (the button, or a token retry). */
  private readonly recheck$ = new Subject<void>();
  private tokenRetries = 0;

  // ---------- Set by your logic ----------
  protected readonly status = signal<PaymentStatus>('waiting');
  /** True while a "Check again" request is running. */
  protected readonly checking = signal(false);

  protected readonly mini = computed(() => MINI[this.status()]);

  constructor() {
    // The shop follows the status: blinking bulbs, lights off, lights on, open.
    effect(() => this.stage.show(SCENE[this.status()]));

    // Read the state when the live connection opens, when the server says a payment changed,
    // after a reconnect, and when asked. A newer read replaces one still running.
    merge(this.hub.watchPayments(), this.recheck$)
      .pipe(
        switchMap(() => this.read()),
        takeUntilDestroyed(),
      )
      .subscribe((snapshot) => {
        if (!snapshot) return;
        this.status.set(toPaymentStatus(snapshot));
        this.retryTokenLater(snapshot);
      });
  }

  protected checkAgain(): void {
    this.checking.set(true);
    this.tokenRetries = 0;
    this.recheck$.next();
  }

  /**
   * The newest invoice, its newest payment and the business, from the API (the live message
   * is only a hint). When the invoice is paid and the business active, the token is refreshed
   * first: the business_access claim only changes in a new token.
   * A failed read gives null and leaves the screen as it is; "Check again" tries once more.
   */
  private read(): Observable<PaymentSnapshot | null> {
    return forkJoin({
      page: this.invoices.list({ pageSize: 1, orderKey: 'CreatedAt', orderDescending: true }),
      tenant: this.tenants.getCurrent(),
    }).pipe(
      switchMap(({ page, tenant }) => {
        const invoice = page.items[0];
        const payment$ =
          invoice && invoice.status !== 'Paid'
            ? this.payments
                .list({
                  filter: { invoiceId: invoice.id },
                  pageSize: 1,
                  orderKey: 'CreatedAt',
                  orderDescending: true,
                })
                .pipe(map((p) => p.items[0]))
            : of(undefined);
        const token$ =
          invoice?.status === 'Paid' && tenant.status === 'Active'
            ? this.auth.refresh()
            : of(undefined);

        return forkJoin({ payment: payment$, token: token$ }).pipe(
          map(
            ({ payment }): PaymentSnapshot => ({
              invoice,
              payment,
              tenant,
              hasAccess: this.tokens.businessAccess(),
            }),
          ),
        );
      }),
      catchError(() => of(null)),
      finalize(() => this.checking.set(false)),
    );
  }

  /** Paid and active but the token still says no: look again in a few seconds. */
  private retryTokenLater(snapshot: PaymentSnapshot): void {
    if (!isWaitingForToken(snapshot) || this.tokenRetries >= TOKEN_RETRY_MAX) return;
    this.tokenRetries++;
    timer(TOKEN_RETRY_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.recheck$.next());
  }
}
