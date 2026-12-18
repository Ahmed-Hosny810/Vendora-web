import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { PagedApiResponse } from '../../../../shared/models/PagedApiResponse';
import { toQueryParams } from '../../../../shared/utils/query-params';
import { Page, unwrap, unwrapPaged } from '../../../../shared/utils/unwrap';
import {
  PaymentStatusDto,
  PaymobCheckoutDto,
  StartPaymobCheckoutRequest,
  SubscriptionPaymentDto,
  SubscriptionPaymentQuery,
} from '../../../models/tenant/subscription-payment.dto';

/** Payments on the signed-in owner's invoices (Tenant service, owner only). */
@Injectable({ providedIn: 'root' })
export class SubscriptionPaymentsService {
  private readonly http = inject(HttpClient);

  list(query: SubscriptionPaymentQuery = {}): Observable<Page<SubscriptionPaymentDto[]>> {
    return this.http
      .get<PagedApiResponse<SubscriptionPaymentDto[]>>('/api/v1/payments', {
        params: toQueryParams(query),
      })
      .pipe(unwrapPaged());
  }

  /**
   * Where the payment stands now: invoice, newest attempt and business status in one small
   * answer. Without an invoice id it looks at the business's newest invoice.
   */
  getStatus(invoiceId?: string): Observable<PaymentStatusDto> {
    return this.http
      .get<ApiResponse<PaymentStatusDto>>('/api/v1/payments/status', {
        params: toQueryParams({ invoiceId }),
      })
      .pipe(unwrap());
  }

  getById(paymentId: string): Observable<SubscriptionPaymentDto> {
    return this.http
      .get<ApiResponse<SubscriptionPaymentDto>>(`/api/v1/payments/${paymentId}`)
      .pipe(unwrap());
  }

  /**
   * Starts (or resumes) the Paymob checkout for an invoice. The backend requires a unique
   * `Idempotency-Key` per attempt: send the same key when asking again for the same attempt.
   */
  startPaymobCheckout(
    req: StartPaymobCheckoutRequest,
    idempotencyKey: string,
  ): Observable<PaymobCheckoutDto> {
    return this.http
      .post<ApiResponse<PaymobCheckoutDto>>('/api/v1/payments/paymob/checkout', req, {
        headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
      })
      .pipe(unwrap());
  }
}
