import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  LucideArrowRight,
  LucideClock,
  LucideIcon,
  LucideLayers,
  LucideMonitor,
  LucidePackage,
  LucideReceiptText,
  LucideStore,
  LucideUserPlus,
} from '@lucide/angular';
import { catchError, of } from 'rxjs';

import { LanguageService } from '../../../core/i18n';
import { TenantsService } from '../../../core/services/tenant/tenants/tenants.service';
import { OnboardingStage } from '../../../layouts/onboarding-layout/onboarding-stage';
import { VdButton } from '../../../shared/components/ui';
import { ChecklistItem } from '../components/checklist-item/checklist-item';
import { OnbHead } from '../components/onb-head/onb-head';
import { OnboardingDraft } from '../onboarding-draft';
import { CHECKLIST_KEYS, ChecklistKey } from '../onboarding.models';

interface ChecklistRow {
  key: ChecklistKey;
  icon: LucideIcon;
  /** Key under onboarding.welcome.tags. */
  tag?: 'tracking' | 'ifNeeded';
}

const ROWS: Record<ChecklistKey, ChecklistRow> = {
  branch: { key: 'branch', icon: LucideStore },
  terminal: { key: 'terminal', icon: LucideMonitor },
  products: { key: 'products', icon: LucidePackage },
  stock: { key: 'stock', icon: LucideLayers, tag: 'tracking' },
  employees: { key: 'employees', icon: LucideUserPlus, tag: 'ifNeeded' },
  shift: { key: 'shift', icon: LucideClock },
  sale: { key: 'sale', icon: LucideReceiptText },
};

/** Where each task's Start button goes. */
const TARGETS: Record<ChecklistKey, string> = {
  branch: '/branches/new',
  terminal: '/branches', // a terminal is added from its branch's page
  products: '/products/new',
  stock: '/inventory/opening',
  employees: '/employees/invite',
  shift: '/pos/shift/open',
  sale: '/pos/checkout',
};

/** "Skip for now" goes here. */
const DASHBOARD = '/overview';

/**
 * After activation: the shop is open, and a checklist leads to the first sale.
 * No stepper here. "Add opening stock" only shows when inventory is tracked.
 */
@Component({
  selector: 'app-welcome-page',
  imports: [TranslocoDirective, VdButton, OnbHead, ChecklistItem, LucideArrowRight],
  templateUrl: './welcome.page.html',
  styleUrl: './welcome.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomePage {
  protected readonly draft = inject(OnboardingDraft);
  private readonly router = inject(Router);

  private readonly lang = inject(LanguageService).lang;

  /**
   * The business as the API has it (name, inventory mode, usage counts). Null while loading and
   * if the call fails; the page then shows what the onboarding draft remembers, if anything.
   */
  private readonly tenant = toSignal(
    inject(TenantsService)
      .getCurrent({ tenantUsageCounters: true })
      .pipe(catchError(() => of(null))),
    { initialValue: null },
  );

  protected readonly businessName = computed(() => {
    const tenant = this.tenant();
    if (!tenant) return this.draft.details().nameEn.trim();
    return (this.lang() === 'ar' ? tenant.nameAr || tenant.nameEn : tenant.nameEn).trim();
  });

  protected readonly tracksInventory = computed(() => {
    const tenant = this.tenant();
    return tenant
      ? tenant.inventoryMode === 'TrackStock'
      : this.draft.details().inventory === 'track';
  });

  /**
   * Tasks already finished. Only what the Tenant service counts is known today: a branch exists,
   * a product exists. The rest (terminal, stock, employees, shift, sale) tick when their
   * services exist.
   */
  protected readonly done = computed<ReadonlySet<ChecklistKey>>(() => {
    const usage = this.tenant()?.tenantUsageCounters;
    const done = new Set<ChecklistKey>();
    if (usage && usage.branchCount > 0) done.add('branch');
    if (usage && usage.productCount > 0) done.add('products');
    return done;
  });

  protected readonly rows = computed(() =>
    CHECKLIST_KEYS.filter((key) => key !== 'stock' || this.tracksInventory()).map(
      (key) => ROWS[key],
    ),
  );
  protected readonly doneCount = computed(
    () => this.rows().filter((row) => this.done().has(row.key)).length,
  );
  /** The first task that isn't done gets the highlight. */
  protected readonly nextKey = computed(
    () => this.rows().find((row) => !this.done().has(row.key))?.key ?? null,
  );

  constructor() {
    inject(OnboardingStage).show({
      step: null,
      caption: 'welcome',
      mood: 'open',
      door: 'open',
      wide: true,
    });
  }

  protected start(key: ChecklistKey): void {
    void this.router.navigateByUrl(TARGETS[key]);
  }

  protected skip(): void {
    void this.router.navigateByUrl(DASHBOARD);
  }
}
