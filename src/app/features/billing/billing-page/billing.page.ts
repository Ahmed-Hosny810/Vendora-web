import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import {
  LucideArrowLeftRight,
  LucideCircleExclamationPoint,
  LucideExternalLink,
  LucideFileText,
  LucideTriangleAlert,
} from '@lucide/angular';
import { forkJoin } from 'rxjs';

import { LanguageService } from '../../../core/i18n';
import { Plan } from '../../../core/models';
import { SubscriptionPlanDto } from '../../../core/models/tenant/subscription-plan.dto';
import { TenantDto } from '../../../core/models/tenant/tenant.dto';
import { SubscriptionInvoiceDto } from '../../../core/models/tenant/subscription-invoice.dto';
import { PaymentReturnService } from '../../../core/services/tenant/payment-return/payment-return.service';
import { PaymobCheckoutService } from '../../../core/services/tenant/paymob-checkout/paymob-checkout.service';
import { SubscriptionInvoicesService } from '../../../core/services/tenant/subscription-invoices/subscription-invoices.service';
import { SubscriptionPlansService } from '../../../core/services/tenant/SubscriptionPlans/subscription-plans.service';
import { TenantsService } from '../../../core/services/tenant/tenants/tenants.service';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { LoadError, PageHead, SkeletonRows } from '../../../shared/components/app';
import {
  isVisibleInvoice,
  toBillingInvoice,
  toPlanUsage,
  toSubscription,
} from '../../../shared/mappers/billing';
import { toPlan } from '../../../shared/mappers/plan';
import { injectDrawer, ToastService, VdButton } from '../../../shared/components/ui';
import { formatDate, formatMoney, formatQty } from '../../../shared/utils/format';
import {
  BillingInvoice,
  ChangePlanResult,
  PlanUsage,
  Subscription,
  USAGE_KEYS,
  usageLevel,
} from '../billing.models';
import {
  ChangePlanData,
  ChangePlanDrawer,
} from '../components/change-plan-drawer/change-plan-drawer';

/**
 * Billing (/billing), owners and admins: the current plan, how much of its
 * limits are used, and the invoices. Unpaid invoices are paid on Paymob's
 * page (no card form in Vendora).
 */
@Component({
  selector: 'app-billing-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    VdButton,
    PageHead,
    LoadError,
    SkeletonRows,
    LucideArrowLeftRight,
    LucideCircleExclamationPoint,
    LucideExternalLink,
    LucideFileText,
    LucideTriangleAlert,
  ],
  templateUrl: './billing.page.html',
  styleUrl: './billing.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/billing/<lang>.json (keys start with "billing.").
  providers: [provideTranslocoScope('billing')],
})
export class BillingPage {
  protected readonly lang = inject(LanguageService).lang;
  protected readonly money = formatMoney;
  protected readonly date = formatDate;
  protected readonly qty = formatQty;
  protected readonly usageKeys = USAGE_KEYS;
  protected readonly level = usageLevel;
  private readonly injector = inject(Injector);
  private readonly openDrawer = injectDrawer();

  private readonly tenants = inject(TenantsService);
  private readonly invoicesApi = inject(SubscriptionInvoicesService);
  private readonly plansApi = inject(SubscriptionPlansService);
  private readonly checkout = inject(PaymobCheckoutService);
  private readonly paymentReturn = inject(PaymentReturnService);
  private readonly transloco = inject(TranslocoService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');

  /** What the API sent. The text on the page is derived from it, so a language switch updates it. */
  private readonly data = signal<{
    tenant: TenantDto;
    invoices: SubscriptionInvoiceDto[];
    plans: SubscriptionPlanDto[];
  } | null>(null);

  protected readonly subscription = computed<Subscription | null>(() => {
    const data = this.data();
    if (!data) return null;
    const subs = data.tenant.tenantSubscriptions.filter((s) => s !== null);
    // The one in use; a business that never paid has only a Pending one.
    const current =
      subs.find((s) => s.status === 'Active' || s.status === 'PastDue') ?? subs[0];
    return current ? toSubscription(current, data.plans, this.lang()) : null;
  });

  protected readonly usage = computed<PlanUsage>(() =>
    toPlanUsage(this.data()?.tenant.tenantUsageCounters ?? null),
  );

  /** Newest first. */
  protected readonly invoices = computed<BillingInvoice[]>(() => {
    const planName = this.subscription()?.plan.name ?? '';
    return (this.data()?.invoices ?? [])
      .filter(isVisibleInvoice)
      .map((dto) => toBillingInvoice(dto, planName));
  });

  /** Every plan the business can switch to (including the current one). */
  protected readonly plans = computed<Plan[]>(() =>
    (this.data()?.plans ?? []).map((p) => toPlan(p, this.lang())),
  );

  /** The invoice whose Paymob page is opening. */
  protected readonly payingId = signal<string | null>(null);

  /** One key per click on "Pay": asking again while waiting reuses it (see PaymobCheckoutService). */
  private idempotencyKey = crypto.randomUUID();

  /** The oldest invoice still to pay: shown in the banner on top. */
  protected readonly due = computed(
    () => [...this.invoices()].reverse().find((inv) => inv.status !== 'paid') ?? null,
  );

  /** One row per limit: used, limit (null = unlimited), share for the bar, level. */
  protected readonly meters = computed(() => {
    const sub = this.subscription();
    if (!sub) return [];
    return USAGE_KEYS.map((key) => {
      const used = this.usage()[key];
      const limit = sub.plan.limits[key];
      return {
        key,
        used,
        limit,
        share: limit ? Math.min(100, (used / limit) * 100) : 0,
        level: usageLevel(used, limit),
      };
    });
  });

  constructor() {
    inject(AppShell).setTitle('billing');
    this.load();
  }

  protected load(): void {
    this.status.set('loading');
    forkJoin({
      tenant: this.tenants.getCurrent({ tenantSubscription: true, tenantUsageCounters: true }),
      // Newest first. One page is plenty for a monthly invoice.
      invoices: this.invoicesApi.list({
        pageSize: 50,
        orderKey: 'CreatedAt',
        orderDescending: true,
      }),
      plans: this.plansApi.getActivePlans(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ tenant, invoices, plans }) => {
          this.data.set({ tenant, invoices: invoices.items, plans });
          this.status.set('ready');
        },
        error: () => this.status.set('error'),
      });
  }

  protected pay(invoice: BillingInvoice): void {
    if (this.payingId()) return;
    this.payingId.set(invoice.id);
    this.idempotencyKey = crypto.randomUUID();

    this.checkout
      .getCheckoutUrl(invoice.id, this.idempotencyKey)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (url) => {
          // Left for the return guard: this payment belongs to Billing, and this is the invoice.
          this.paymentReturn.set('billing', invoice.id);
          window.location.assign(url);
        },
        error: () => {
          this.payingId.set(null);
          this.toast.error(this.transloco.translate('billing.page.payFailed'));
        },
      });
  }

  protected changePlan(): void {
    const sub = this.subscription();
    if (!sub) return;
    this.openDrawer<Plan, ChangePlanData, ChangePlanDrawer>(ChangePlanDrawer, {
      data: {
        plans: this.plans(),
        currentId: sub.plan.id,
        usage: this.usage(),
        change: (plan) => this.saveChange(plan),
      },
      injector: this.injector,
    });
  }

  private async saveChange(plan: Plan): Promise<ChangePlanResult> {
    // TODO(you): the Tenant service has no "change plan" endpoint yet (only the domain method
    //  TenantSubscription.ChangePlan). Add it, then call it here:
    //  - success: reload (this.load()) and toast "You're now on {{plan}}"
    void plan;
    return 'failed';
  }
}
