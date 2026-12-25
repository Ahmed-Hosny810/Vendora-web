import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { PagedApiResponse } from '../../../../shared/models/PagedApiResponse';
import { fetchAllPages, MAX_PAGE_SIZE } from '../../../../shared/utils/fetch-all-pages';
import { toQueryParams } from '../../../../shared/utils/query-params';
import { unwrap, unwrapPaged } from '../../../../shared/utils/unwrap';
import {
  CreatePaymentMethodRequest,
  PaymentMethodDto,
  UpdatePaymentMethodRequest,
} from '../../../models/sales/payment-method.dto';

const URL = '/api/v1/PaymentMethods';

/** How customers can pay the shop (Sales service). Only owners and admins can change them. */
@Injectable({ providedIn: 'root' })
export class PaymentMethodsService {
  private readonly http = inject(HttpClient);

  /** All of them, active or not, in checkout order. */
  list(): Observable<PaymentMethodDto[]> {
    return fetchAllPages((page) => this.search(page, MAX_PAGE_SIZE));
  }

  /** At least one can be used at checkout. */
  hasActive(): Observable<boolean> {
    return this.search(1, 1, { isActive: true }).pipe(map((page) => page.totalCount > 0));
  }

  create(request: CreatePaymentMethodRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(URL, request).pipe(unwrap());
  }

  update(request: UpdatePaymentMethodRequest): Observable<string> {
    return this.http
      .put<ApiResponse<string>>(`${URL}/${request.paymentMethodId}`, request)
      .pipe(unwrap());
  }

  /** Every id, first one first. Fails when the list changed since it was loaded. */
  reorder(paymentMethodIds: string[]): Observable<boolean> {
    return this.http
      .put<ApiResponse<boolean>>(`${URL}/order`, { paymentMethodIds })
      .pipe(unwrap());
  }

  private search(pageNumber: number, pageSize: number, filter: { isActive?: boolean } = {}) {
    const params = toQueryParams({
      parameter: { pageNumber, pageSize, orderKey: 'SortOrder', filter },
    });
    return this.http.get<PagedApiResponse<PaymentMethodDto[]>>(URL, { params }).pipe(unwrapPaged());
  }
}
