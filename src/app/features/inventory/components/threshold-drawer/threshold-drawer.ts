import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { form, FormField, submit, validate } from '@angular/forms/signals';
import { TranslocoDirective } from '@jsverse/transloco';
import { LucideCheck, LucideCircleExclamationPoint, LucideX } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import { StockBalancesService } from '../../../../core/services/inventory/stock-balances/stock-balances.service';
import { VdButton, VdDialogTitle, VdIconButton } from '../../../../shared/components/ui';
import { toStockItem } from '../../../../shared/mappers/stock';
import { MAX_PAGE_SIZE } from '../../../../shared/utils/fetch-all-pages';
import { formatQty } from '../../../../shared/utils/format';
import { isBalanceChanged } from '../../inventory-errors';
import { StockItem } from '../../inventory.models';

export interface ThresholdDrawerData {
  item: StockItem;
  branchName: string;
}

/**
 * When to warn that an item is low at one branch, in a side drawer.
 * Saves by itself, and closes with true once saved.
 */
@Component({
  selector: 'app-threshold-drawer',
  imports: [
    TranslocoDirective,
    FormField,
    VdButton,
    VdIconButton,
    VdDialogTitle,
    LucideCheck,
    LucideCircleExclamationPoint,
    LucideX,
  ],
  templateUrl: './threshold-drawer.html',
  styleUrl: './threshold-drawer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThresholdDrawer {
  protected readonly data = inject<ThresholdDrawerData>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly api = inject(StockBalancesService);
  protected readonly qty = formatQty;

  /** Replaced with the latest one when the stock changes while the drawer is open. */
  protected readonly item = signal(this.data.item);

  protected readonly model = signal({ level: this.data.item.lowStockThreshold });
  protected readonly levelForm = form(this.model, (f) => {
    validate(f.level, ({ value }) => {
      const level = value();
      if (!(level >= 0)) return { kind: 'min' };
      return !this.item().allowFractions && !Number.isInteger(level) ? { kind: 'whole' } : null;
    });
  });
  protected readonly levelError = computed(() => {
    const field = this.levelForm.level();
    return field.touched() ? field.errors()[0]?.kind : undefined;
  });

  /** 'changed': the latest stock is loaded, so saving again works. */
  protected readonly status = signal<'idle' | 'saving' | 'changed' | 'failed'>('idle');
  protected readonly saving = computed(() => this.status() === 'saving');

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) return;
    await submit(this.levelForm, async () => {
      this.status.set('saving');
      const { branchId, productId, variantId, rowVersion } = this.item();
      try {
        await firstValueFrom(
          this.api.updateThreshold({
            branchId,
            productId,
            productVariantId: variantId,
            lowStockThreshold: this.model().level,
            rowVersion,
          }),
        );
        this.ref.close(true);
      } catch (error) {
        const reloaded = isBalanceChanged(error) && (await this.reloadItem());
        this.status.set(reloaded ? 'changed' : 'failed');
      }
    });
  }

  /** Any sale changes the row's version, so take the new one and keep the number typed. */
  private async reloadItem(): Promise<boolean> {
    const { key, branchId, productId, variantId } = this.item();
    try {
      const page = await firstValueFrom(
        this.api.search(1, MAX_PAGE_SIZE, {
          branchId,
          productId,
          ...(variantId && { productVariantId: variantId }),
        }),
      );
      const latest = page.items.find((x) => x.id === key);
      if (latest) this.item.set(toStockItem(latest));
      return !!latest;
    } catch {
      return false;
    }
  }
}
