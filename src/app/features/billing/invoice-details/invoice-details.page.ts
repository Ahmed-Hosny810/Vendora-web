import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { LucideArrowLeft, LucideExternalLink, LucidePrinter } from '@lucide/angular';
import { forkJoin } from 'rxjs';

import { LanguageService } from '../../../core/i18n';
import { SubscriptionInvoiceDto } from '../../../core/models/tenant/subscription-invoice.dto';
import { TenantDto } from '../../../core/models/tenant/tenant.dto';
import { PaymentReturnService } from '../../../core/services/tenant/payment-return/payment-return.service';
import { PaymobCheckoutService } from '../../../core/services/tenant/paymob-checkout/paymob-checkout.service';
import { SubscriptionInvoicesService } from '../../../core/services/tenant/subscription-invoices/subscription-invoices.service';
import { TenantsService } from '../../../core/services/tenant/tenants/tenants.service';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { LoadError } from '../../../shared/components/app';
import { ToastService, VdButton, VdWordmark } from '../../../shared/components/ui';
import { toBillingInvoice } from '../../../shared/mappers/billing';
import { formatDate, formatMoney } from '../../../shared/utils/format';
import { InvoiceDetails } from '../billing.models';

/**
 * One Vendora invoice (/billing/invoices/:id), as a printable page.
 * Paid invoices get a PAID stamp; unpaid ones a Pay button that opens Paymob.
 */
@Component({
  selector: 'app-invoice-details-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    VdWordmark,
    LoadError,
    LucideArrowLeft,
    LucideExternalLink,
    LucidePrinter,
  ],
  templateUrl: './invoice-details.page.html',
  styleUrl: './invoice-details.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideTranslocoScope('billing')],
})
export class InvoiceDetailsPage {
  protected readonly lang = inject(LanguageService).lang;
  protected readonly money = formatMoney;
  protected readonly date = formatDate;
  /** From the URL: /billing/invoices/<id>. */
  protected readonly invoiceId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  private readonly shell = inject(AppShell);

  private readonly invoicesApi = inject(SubscriptionInvoicesService);
  private readonly tenants = inject(TenantsService);
  private readonly checkout = inject(PaymobCheckoutService);
  private readonly paymentReturn = inject(PaymentReturnService);
  private readonly transloco = inject(TranslocoService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly paying = signal(false);

  /** What the API sent; the page text is derived from it so a language switch updates it. */
  private readonly data = signal<{ invoice: SubscriptionInvoiceDto; tenant: TenantDto } | null>(
    null,
  );

  protected readonly invoice = computed<InvoiceDetails | null>(() => {
    const data = this.data();
    if (!data) return null;
    const ar = this.lang() === 'ar';
    const subscription =
      data.tenant.tenantSubscriptions.find((s) => s?.id === data.invoice.tenantSubscriptionId) ??
      data.tenant.tenantSubscriptions.find((s) => s !== null) ??
      null;
    const planName =
      (ar
        ? subscription?.planNameAr || subscription?.planNameEn
        : subscription?.planNameEn || subscription?.planNameAr) ?? '';
    const businessName =
      (ar ? data.tenant.nameAr || data.tenant.nameEn : data.tenant.nameEn) || data.tenant.nameEn;
    return { ...toBillingInvoice(data.invoice, planName), businessName };
  });

  private idempotencyKey = crypto.randomUUID();

  constructor() {
    this.shell.setPage({ key: 'pages.invoice' }, [
      { key: 'nav.billing', link: '/billing' },
      { key: 'pages.invoice' },
    ]);
    this.load();
  }

  protected load(): void {
    this.status.set('loading');
    forkJoin({
      invoice: this.invoicesApi.getById(this.invoiceId),
      tenant: this.tenants.getCurrent({ tenantSubscription: true }),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ invoice, tenant }) => {
          this.data.set({ invoice, tenant });
          this.status.set('ready');
          // The number replaces the generic title in the top bar.
          this.shell.setPage({ text: invoice.invoiceNumber }, [
            { key: 'nav.billing', link: '/billing' },
            { text: invoice.invoiceNumber },
          ]);
        },
        // Not found (also another business's invoice: the API answers 404) or a failure.
        error: () => this.status.set('error'),
      });
  }

  protected print(): void {
    window.print();
  }

  protected pay(): void {
    if (this.paying()) return;
    this.paying.set(true);
    this.idempotencyKey = crypto.randomUUID();

    this.checkout
      .getCheckoutUrl(this.invoiceId, this.idempotencyKey)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (url) => {
          this.paymentReturn.set('billing', this.invoiceId);
          window.location.assign(url);
        },
        error: () => {
          this.paying.set(false);
          this.toast.error(this.transloco.translate('billing.page.payFailed'));
        },
      });
  }
}
