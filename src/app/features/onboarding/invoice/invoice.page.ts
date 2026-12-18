import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideExternalLink, LucideLock } from '@lucide/angular';
import { forkJoin } from 'rxjs';

import { SubscriptionInvoiceDto } from '../../../core/models/tenant/subscription-invoice.dto';
import { TenantDto } from '../../../core/models/tenant/tenant.dto';
import { PaymentReturnService } from '../../../core/services/tenant/payment-return/payment-return.service';
import { SubscriptionInvoicesService } from '../../../core/services/tenant/subscription-invoices/subscription-invoices.service';
import { SubscriptionPaymentsService } from '../../../core/services/tenant/subscription-payments/subscription-payments.service';
import { TenantsService } from '../../../core/services/tenant/tenants/tenants.service';
import { OnboardingStage } from '../../../layouts/onboarding-layout/onboarding-stage';
import { ToastService, VdButton } from '../../../shared/components/ui';
import { ErrorBox } from '../components/error-box/error-box';
import { OnbHead } from '../components/onb-head/onb-head';
import { OnboardingInvoice } from '../onboarding.models';

/**
 * Step 4 of 4: the first invoice, paid on Paymob's checkout page.
 * The business already exists here, so the stepper no longer links back.
 *  - loading:     skeleton card
 *  - ready:       the invoice + Proceed to payment
 *  - redirecting: button busy while Paymob opens, with a Try again link
 *  - error:       "We couldn't load your invoice" + Try again
 */
@Component({
  selector: 'app-invoice-page',
  imports: [TranslocoDirective, VdButton, OnbHead, ErrorBox, LucideExternalLink, LucideLock],
  templateUrl: './invoice.page.html',
  styleUrl: './invoice.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoicePage {
  private readonly invoices = inject(SubscriptionInvoicesService);
  private readonly payments = inject(SubscriptionPaymentsService);
  private readonly tenants = inject(TenantsService);
  private readonly paymentReturn = inject(PaymentReturnService);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly status = signal<'loading' | 'ready' | 'redirecting' | 'error'>('loading');

  /** What the API sent; the page text is derived from it so a language switch updates it. */
  private readonly data = signal<{ invoice: SubscriptionInvoiceDto; tenant: TenantDto } | null>(
    null,
  );
  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  protected readonly invoice = computed<OnboardingInvoice | null>(() => {
    const data = this.data();
    if (!data) return null;

    const ar = this.lang() === 'ar';
    const subscription = data.tenant.tenantSubscriptions.find((s) => s !== null) ?? null;
    const planName = ar
      ? (subscription?.planNameAr ?? subscription?.planNameEn)
      : (subscription?.planNameEn ?? subscription?.planNameAr);

    return {
      number: data.invoice.invoiceNumber,
      businessName: data.tenant.nameEn,
      planName: planName ?? '',
      amount: data.invoice.total,
    };
  });

  /**
   * One key for one payment attempt: asking again (the Try again link, or the server asking us
   * to wait) reuses it, so the backend never starts a second payment for the same click.
   */
  private readonly idempotencyKey = crypto.randomUUID();
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private retries = 0;

  protected readonly redirecting = computed(() => this.status() === 'redirecting');

  constructor() {
    inject(OnboardingStage).show({
      step: 3,
      caption: 'invoice',
      door: 'openingSoon',
      compact: true,
    });
    this.destroyRef.onDestroy(() => clearTimeout(this.retryTimer));
    this.loadInvoice();
  }

  protected loadInvoice(): void {
    this.status.set('loading');
    forkJoin({
      // The newest invoice: the first one, created together with the business.
      page: this.invoices.list({ pageSize: 1, orderKey: 'CreatedAt', orderDescending: true }),
      tenant: this.tenants.getCurrent({ tenantSubscription: true }),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ page, tenant }) => {
          const invoice = page.items[0];
          if (!invoice) {
            this.status.set('error');
            return;
          }
          // Already paid (the owner came back to this page): the status page takes it from here.
          if (invoice.status === 'Paid') {
            void this.router.navigateByUrl('/onboarding/payment', { replaceUrl: true });
            return;
          }
          this.data.set({ invoice, tenant });
          this.status.set('ready');
        },
        error: () => this.status.set('error'),
      });
  }

  protected pay(): void {
    const invoice = this.data()?.invoice;
    if (!invoice) return;

    this.status.set('redirecting');
    this.retries = 0;
    clearTimeout(this.retryTimer);
    this.startCheckout(invoice.id);
  }

  /** Asks for the checkout page; "Processing" and "PaymentPending" mean ask again shortly. */
  private startCheckout(invoiceId: string): void {
    this.payments
      .startPaymobCheckout({ invoiceId }, this.idempotencyKey)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (checkout) => {
          if (checkout.checkoutStatus === 'Ready' && checkout.checkoutUrl) {
            // Left for the return guard: this payment belongs to the onboarding flow.
            this.paymentReturn.set('onboarding');
            this.document.location.assign(checkout.checkoutUrl);
            return;
          }
          if (++this.retries > MAX_RETRIES) {
            this.fail();
            return;
          }
          const seconds = checkout.retryAfterSeconds ?? DEFAULT_RETRY_SECONDS;
          this.retryTimer = setTimeout(() => this.startCheckout(invoiceId), seconds * 1000);
        },
        error: () => this.fail(),
      });
  }

  private fail(): void {
    this.status.set('ready');
    this.toast.error(this.transloco.translate('onboarding.invoice.payFailed'));
  }
}

/** How many times "wait and ask again" repeats before giving up. */
const MAX_RETRIES = 10;
/** Used when the server doesn't say how long to wait. */
const DEFAULT_RETRY_SECONDS = 3;
