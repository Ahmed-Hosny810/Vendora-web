import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { PagedApiResponse } from '../../../../shared/models/PagedApiResponse';
import { toQueryParams } from '../../../../shared/utils/query-params';
import { Page, unwrap, unwrapPaged } from '../../../../shared/utils/unwrap';
import {
  SubscriptionInvoiceDto,
  SubscriptionInvoiceQuery,
} from '../../../models/tenant/subscription-invoice.dto';

/** The signed-in owner's own Vendora invoices (Tenant service, owner only). */
@Injectable({ providedIn: 'root' })
export class SubscriptionInvoicesService {
  private readonly http = inject(HttpClient);

  list(query: SubscriptionInvoiceQuery = {}): Observable<Page<SubscriptionInvoiceDto[]>> {
    return this.http
      .get<PagedApiResponse<SubscriptionInvoiceDto[]>>('/api/v1/tenant-invoices', {
        params: toQueryParams(query),
      })
      .pipe(unwrapPaged());
  }

  getById(invoiceId: string): Observable<SubscriptionInvoiceDto> {
    return this.http
      .get<ApiResponse<SubscriptionInvoiceDto>>(`/api/v1/tenant-invoices/${invoiceId}`)
      .pipe(unwrap());
  }
}
