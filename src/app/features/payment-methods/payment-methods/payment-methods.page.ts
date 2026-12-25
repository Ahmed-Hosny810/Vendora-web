import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { provideTranslocoScope, TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import {
  LucideArrowDown,
  LucideArrowUp,
  LucideBanknote,
  LucideCreditCard,
  LucideGripVertical,
  LucidePencil,
  LucidePlus,
  LucideTriangleExclamationPoint,
  LucideWallet,
} from '@lucide/angular';
import { firstValueFrom, map } from 'rxjs';

import { PaymentMethodsService } from '../../../core/services/sales/payment-methods/payment-methods.service';
import { AppSession } from '../../../core/session';
import { AppShell } from '../../../layouts/app-layout/app-shell';
import { LoadError, PageHead, SkeletonRows } from '../../../shared/components/app';
import { injectDrawer, ToastService, VdButton, VdIconButton } from '../../../shared/components/ui';
import {
  toCreatePaymentMethodRequest,
  toPaymentMethod,
  toUpdatePaymentMethodRequest,
} from '../../../shared/mappers/payment-method';
import {
  PaymentMethodDrawer,
  PaymentMethodDrawerData,
} from '../components/payment-method-drawer/payment-method-drawer';
import { paymentSaveError } from '../payment-method-errors';
import {
  paymentIcon,
  PaymentMethod,
  PaymentMethodForm,
  PaymentSaveResult,
  SUGGESTED_METHODS,
  SuggestedMethod,
} from '../payment-methods.models';

/**
 * Payment methods (/payment-methods): the ways customers can pay, in the order cashiers see
 * them. Reorder by dragging the grip or with the arrows. A method is turned off, never deleted,
 * because past sales refer to it. The usual ones can be added with one click.
 */
@Component({
  selector: 'app-payment-methods-page',
  imports: [
    TranslocoDirective,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    VdButton,
    VdIconButton,
    PageHead,
    LoadError,
    SkeletonRows,
    LucideArrowDown,
    LucideArrowUp,
    LucideBanknote,
    LucideCreditCard,
    LucideGripVertical,
    LucidePencil,
    LucidePlus,
    LucideTriangleExclamationPoint,
    LucideWallet,
  ],
  templateUrl: './payment-methods.page.html',
  styleUrl: './payment-methods.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Loads public/i18n/payment-methods/<lang>.json (keys start with "paymentMethods.").
  providers: [provideTranslocoScope({ scope: 'payment-methods', alias: 'paymentMethods' })],
})
export class PaymentMethodsPage {
  private readonly api = inject(PaymentMethodsService);
  private readonly session = inject(AppSession);
  private readonly toast = inject(ToastService);
  private readonly transloco = inject(TranslocoService);
  private readonly injector = inject(Injector);
  private readonly openDrawer = injectDrawer();
  protected readonly icon = paymentIcon;

  private readonly data = rxResource({
    stream: () => this.api.list().pipe(map((list) => list.map(toPaymentMethod))),
  });
  protected readonly status = computed<'loading' | 'ready' | 'error'>(() =>
    this.data.hasValue() ? 'ready' : this.data.error() ? 'error' : 'loading',
  );
  /** In checkout order. Moved here first, then on the server. */
  protected readonly rows = linkedSignal<PaymentMethod[]>(() =>
    this.data.hasValue() ? this.data.value() : [],
  );
  /** Cashiers couldn't take any payment. */
  protected readonly noneActive = computed(
    () => this.rows().length > 0 && !this.rows().some((m) => m.active),
  );
  /** The usual methods this shop doesn't have yet. */
  protected readonly suggestions = computed(() => {
    const codes = new Set(this.rows().map((m) => m.code));
    return SUGGESTED_METHODS.filter((s) => !codes.has(s.code));
  });

  /** The method (its id, or a suggestion's code) or the order that is being saved: one at a time. */
  protected readonly saving = signal<string | null>(null);
  /** The method saved last: its row flashes once. */
  protected readonly newId = signal<string | null>(null);

  constructor() {
    inject(AppShell).setPage({ key: 'nav.paymentMethods' }, [
      { key: 'nav.settings', link: '/settings' },
      { key: 'nav.paymentMethods' },
    ]);
  }

  protected load(): void {
    this.data.reload();
  }

  // ---------- Add and edit ----------
  protected open(method?: PaymentMethod): void {
    this.openDrawer<PaymentMethodForm, PaymentMethodDrawerData, PaymentMethodDrawer>(
      PaymentMethodDrawer,
      {
        data: { method, save: (value) => this.save(value, method) },
        injector: this.injector,
      },
    );
  }

  /** Called by the drawer's Save. Returns what happened; the drawer shows it. */
  private async save(
    value: PaymentMethodForm,
    existing?: PaymentMethod,
  ): Promise<PaymentSaveResult> {
    try {
      this.saved(
        await firstValueFrom(
          existing
            ? this.api.update(toUpdatePaymentMethodRequest(existing, value))
            : this.api.create(toCreatePaymentMethodRequest(value, this.nextOrder())),
        ),
      );
      return 'saved';
    } catch (error) {
      const result = paymentSaveError(error);
      if (result === 'changed') this.load();
      return result;
    }
  }

  protected async addSuggested(suggested: SuggestedMethod): Promise<void> {
    if (this.saving()) return;
    this.saving.set(suggested.code);
    const form: PaymentMethodForm = {
      name: this.t('suggested.' + suggested.code),
      code: suggested.code,
      isCash: suggested.isCash,
      requiresReference: false,
    };
    if ((await this.save(form)) !== 'saved') this.failed();
    this.saving.set(null);
  }

  protected async toggle(method: PaymentMethod): Promise<void> {
    if (this.saving()) return;
    this.saving.set(method.id);
    try {
      const request = toUpdatePaymentMethodRequest(method, method, !method.active);
      this.saved(await firstValueFrom(this.api.update(request)));
    } catch {
      this.failed();
    } finally {
      this.saving.set(null);
    }
  }

  // ---------- Order ----------
  protected drop(event: CdkDragDrop<PaymentMethod[]>): void {
    void this.move(event.previousIndex, event.currentIndex);
  }

  protected async move(from: number, to: number): Promise<void> {
    if (this.saving() || from === to || to < 0 || to >= this.rows().length) return;
    const rows = [...this.rows()];
    moveItemInArray(rows, from, to);
    this.rows.set(rows);
    this.saving.set('order');
    try {
      await firstValueFrom(this.api.reorder(rows.map((m) => m.id)));
      this.load(); // every moved method has a new version
    } catch {
      this.failed(); // puts the saved order back
    } finally {
      this.saving.set(null);
    }
  }

  private nextOrder(): number {
    return Math.max(0, ...this.rows().map((m) => m.sortOrder)) + 1;
  }

  private saved(id: string): void {
    this.newId.set(id);
    this.load();
    this.toast.success(this.t('saved'));
    this.session.reloadWorkspace(); // "Configure payment methods" on the setup checklist
  }

  /** The list may be out of date, so show what is really saved. */
  private failed(): void {
    // The last known order right away, then the latest one.
    if (this.data.hasValue()) this.rows.set(this.data.value());
    this.load();
    this.toast.error(this.t('failed'));
  }

  private t(key: string): string {
    return this.transloco.translate('paymentMethods.list.' + key);
  }
}
