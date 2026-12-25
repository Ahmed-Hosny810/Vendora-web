import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { TransferStatus } from '../../transfers.models';

/** "On the way", as a coloured badge. */
@Component({
  selector: 'app-transfer-status',
  imports: [TranslocoDirective],
  template: `
    <span
      *transloco="let t; read: 'transfers.status'"
      class="vd-badge vd-badge--pill vd-badge--dot"
      [class.vd-badge--warning]="status() === 'requested' || status() === 'partly'"
      [class.vd-badge--info]="status() === 'sent'"
      [class.vd-badge--brand]="status() === 'approved'"
      [class.vd-badge--success]="status() === 'received'"
      >{{ t(status()) }}</span
    >
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransferStatusBadge {
  readonly status = input.required<TransferStatus>();
}
