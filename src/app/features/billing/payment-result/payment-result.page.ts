import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import {
  LucideCircleCheck,
  LucideCircleX,
  LucideExternalLink,
  LucideFileText,
  LucideLoaderCircle,
  LucideRefreshCw,
} from '@lucide/angular';
import {
  catchError,
  defer,
  EMPTY,
  filter,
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

import { LanguageService } from '../../../core/i18n';
import { PaymentStatusDto } from '../../../core/models/tenant/subscription-payment.dto';
import { AuthService } from '../../../core/services/identity/auth/auth.service';
import { TokenStoreService } from '../../../core/services/identity/token-store/token-store.service';
import { PaymentReturnService } from '../../../core/services/tenant/payment-return/payment-return.service';
import { PaymobCheckoutService } from '../../../core/services/tenant/paymob-checkout/paymob-checkout.service';
import { SubscriptionInvoicesService } from '../../../core/services/tenant/subscription-invoices/subscription-invoices.service';
import { SubscriptionPaymentsService } from '../../../core/services/tenant/subscription-payments/subscription-payments.service';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { ToastService, VdButton } from '../../../shared/components/ui';
import { formatDate, formatMoney } from '../../../shared/utils/format';
import { nextPollDelay, TOKEN_REFRESH_MS } from '../../onboarding/payment-status/payment-status';

/**
 * What the page shows:
 *  - checking: asking the API every few seconds
 *  - paid / failed: final
 *  - slow: two minutes passed without an answer; "Check again" starts a new round
 */
export type RenewalPaymentStatus = 'checking' | 'paid' | 'failed' | 'slow';

/** The invoice the owner just tried to pay. */
export interface PaidInvoiceInfo {
  id: string;
  number: string;
  amount: number;
  /** The paid period ends on this day (shown when paid). */
  paidUntil: Date;
}

/**
 * Back from Paymob after paying a Vendora invoice (/billing/payment).
 * Checking → paid (with the new end date) or failed (try again).
 * The onboarding has its own payment page; this one is for renewals and
 * any later invoice paid from Billing.
 */
@Component({
  selector: 'app-payment-result-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    LucideCircleCheck,
    LucideCircleX,
    LucideExternalLink,
    LucideFileText,
    LucideLoaderCircle,
    LucideRefreshCw,
  ],
  templateUrl: './payment-result.page.html',
  styleUrl: './payment-result.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideTranslocoScope('billing')],
})
export class PaymentResultPage {
  protected readonly lang = inject(LanguageService).lang;
  protected readonly money = formatMoney;
  protected readonly date = formatDate;

  private readonly payments = inject(SubscriptionPaymentsService);
  private readonly invoices = inject(SubscriptionInvoicesService);
  private readonly checkout = inject(PaymobCheckoutService);
  private readonly paymentReturn = inject(PaymentReturnService);
  private readonly auth = inject(AuthService);
  private readonly tokens = inject(TokenStoreService);
  private readonly transloco = inject(TranslocoService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  /** The invoice that was being paid; without it (new tab) the API answers for the newest one. */
  private readonly invoiceId = this.paymentReturn.invoiceId() ?? undefined;
  private readonly recheck$ = new Subject<void>();
  private lastTokenRefreshAt = 0;
  private idempotencyKey = crypto.randomUUID();

  protected readonly status = signal<RenewalPaymentStatus>('checking');
  protected readonly invoice = signal<PaidInvoiceInfo | null>(null);
  /** "Try again" is opening Paymob. */
  protected readonly retrying = signal(false);

  constructor() {
    inject(AppShell).setPage({ key: 'pages.payment' }, [
      { key: 'nav.billing', link: '/billing' },
      { key: 'pages.payment' },
    ]);

    // Same loop as the onboarding payment screen: ask now, again when the tab comes back or
    // "Check again" is pressed, nothing while the tab is hidden.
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
    this.status.set('checking');
    this.lastTokenRefreshAt = 0;
    this.recheck$.next();
  }

  protected retry(): void {
    const invoice = this.invoice();
    if (!invoice || this.retrying()) return;
    this.retrying.set(true);
    this.idempotencyKey = crypto.randomUUID();

    this.checkout
      .getCheckoutUrl(invoice.id, this.idempotencyKey)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (url) => {
          this.paymentReturn.set('billing', invoice.id);
          window.location.assign(url);
        },
        error: () => {
          this.retrying.set(false);
          this.toast.error(this.transloco.translate('billing.page.payFailed'));
        },
      });
  }

  /** Reads now and again after a short wait until paid, failed, or two minutes have passed. */
  private pollRound(): Observable<void> {
    const startedAt = Date.now();
    return defer(() => this.read()).pipe(
      tap((next) => {
        if (!next) return;
        this.status.set(next);
        if (next === 'paid') this.paymentReturn.clear();
      }),
      repeat({
        delay: () => {
          const wait = nextPollDelay(Date.now() - startedAt, this.finalState());
          if (wait === null) {
            // Gave up without an answer: the button takes over.
            if (this.status() === 'checking') this.status.set('slow');
            return EMPTY;
          }
          return timer(wait);
        },
      }),
      map(() => undefined),
    );
  }

  /** The screen's state in the words nextPollDelay knows. */
  private finalState(): 'waiting' | 'failed' | 'active' {
    const status = this.status();
    return status === 'paid' ? 'active' : status === 'failed' ? 'failed' : 'waiting';
  }

  /** One read. A failed read gives null: the screen stays as it is and the next round tries again. */
  private read(): Observable<RenewalPaymentStatus | null> {
    return this.payments.getStatus(this.invoiceId).pipe(
      switchMap((status) => this.toState(status)),
      catchError(() => of(null)),
    );
  }

  private toState(status: PaymentStatusDto): Observable<RenewalPaymentStatus> {
    if (!status.invoiceId) return of('checking');

    const paid = status.invoiceStatus === 'Paid';
    const failed = !paid && status.paymentStatus === 'Failed';
    if (!paid && !failed) return of('checking');

    // Paid or failed: load the invoice for the numbers, then decide.
    return this.invoices.getById(status.invoiceId).pipe(
      switchMap((invoice) => {
        this.invoice.set({
          id: invoice.id,
          number: invoice.invoiceNumber,
          amount: invoice.total,
          paidUntil: new Date(invoice.periodEnd),
        });
        if (failed) return of<RenewalPaymentStatus>('failed');

        // The access flag in the token can lag a payment (it was denied before): wait for it.
        if (status.tenantStatus === 'Active' && !this.tokens.businessAccess()) {
          if (Date.now() - this.lastTokenRefreshAt < TOKEN_REFRESH_MS) {
            return of<RenewalPaymentStatus>('checking');
          }
          this.lastTokenRefreshAt = Date.now();
          return this.auth.refresh().pipe(
            map((): RenewalPaymentStatus => (this.tokens.businessAccess() ? 'paid' : 'checking')),
            catchError(() => of<RenewalPaymentStatus>('checking')),
          );
        }
        return of<RenewalPaymentStatus>('paid');
      }),
    );
  }
}
