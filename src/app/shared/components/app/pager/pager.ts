import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';

import { VdButton } from '../../ui';

/**
 * "21–40 of 143" with Previous and Next, under a table. Shows nothing when everything fits
 * on one page.
 *
 * @example
 * <app-pager [page]="page()" [pageSize]="20" [total]="total()" [busy]="refreshing()"
 *            (pageChange)="pageNumber.set($event)" />
 */
@Component({
  selector: 'app-pager',
  imports: [TranslocoDirective, VdButton, LucideChevronLeft, LucideChevronRight],
  template: `
    @if (total() > pageSize()) {
      <nav class="pager" *transloco="let t; read: 'pager'" [attr.aria-label]="t('label')">
        <span role="status">{{ t('range', range()) }}</span>
        <button
          vdButton
          size="sm"
          type="button"
          [disabled]="busy() || page() === 1"
          (click)="pageChange.emit(page() - 1)"
        >
          <svg lucideChevronLeft class="vd-flip-rtl" aria-hidden="true"></svg>{{ t('previous') }}
        </button>
        <button
          vdButton
          size="sm"
          type="button"
          [disabled]="busy() || range().last >= total()"
          (click)="pageChange.emit(page() + 1)"
        >
          {{ t('next') }}<svg lucideChevronRight class="vd-flip-rtl" aria-hidden="true"></svg>
        </button>
      </nav>
    }
  `,
  styles: `
    .pager {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 12px;
      border-top: 1px solid var(--line);
      color: var(--ink-500);
      font-size: 13px;
    }
    span {
      margin-inline-end: auto;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Pager {
  /** The page on screen, from 1. */
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  /** Rows on all pages together. */
  readonly total = input.required<number>();
  /** Another page is loading. */
  readonly busy = input(false);
  readonly pageChange = output<number>();

  protected readonly range = computed(() => ({
    first: (this.page() - 1) * this.pageSize() + 1,
    last: Math.min(this.page() * this.pageSize(), this.total()),
    total: this.total(),
  }));
}
