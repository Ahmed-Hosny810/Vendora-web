import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, throwError } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { PagedApiResponse } from '../../../../shared/models/PagedApiResponse';
import { fetchAllPages, MAX_PAGE_SIZE } from '../../../../shared/utils/fetch-all-pages';
import { toQueryParams } from '../../../../shared/utils/query-params';
import { toApiError } from '../../../../shared/utils/to-api-error';
import { unwrap, unwrapPaged } from '../../../../shared/utils/unwrap';
import {
  CashierShiftDto,
  CashierShiftFilter,
  CashierShiftSummaryDto,
  CloseCashierShiftRequest,
  CloseCashierShiftResult,
  OpenCashierShiftRequest,
} from '../../../models/sales/cashier-shift.dto';

const URL = '/api/v1/CashierShifts';

/** Cashier shifts (Sales service). Cashiers only get their own; owners and admins get all. */
@Injectable({ providedIn: 'root' })
export class CashierShiftsService {
  private readonly http = inject(HttpClient);

  /** My open shift, or null. */
  getCurrent(): Observable<CashierShiftDto | null> {
    return this.http.get<ApiResponse<CashierShiftDto>>(`${URL}/current`).pipe(
      unwrap(),
      // The backend answers "no open shift" with a 404.
      catchError((error) =>
        toApiError(error).status === 404 ? of(null) : throwError(() => error),
      ),
    );
  }

  /** Newest first. */
  list(filter: CashierShiftFilter): Observable<CashierShiftDto[]> {
    return fetchAllPages((page) => this.search(page, MAX_PAGE_SIZE, filter));
  }

  /** Someone opened a shift before, at any branch. */
  hasAny(): Observable<boolean> {
    return this.search(1, 1).pipe(map((page) => page.totalCount > 0));
  }

  getById(id: string): Observable<CashierShiftDto> {
    return this.http.get<ApiResponse<CashierShiftDto>>(`${URL}/${id}`).pipe(unwrap());
  }

  /** Owners and admins only. */
  getSummary(id: string): Observable<CashierShiftSummaryDto> {
    return this.http
      .get<ApiResponse<CashierShiftSummaryDto>>(`${URL}/${id}/summary`)
      .pipe(unwrap());
  }

  /** Returns the new shift id. */
  open(request: OpenCashierShiftRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(`${URL}/open`, request).pipe(unwrap());
  }

  close(request: CloseCashierShiftRequest): Observable<CloseCashierShiftResult> {
    return this.http
      .post<ApiResponse<CloseCashierShiftResult>>(`${URL}/close`, request)
      .pipe(unwrap());
  }

  private search(pageNumber: number, pageSize: number, filter: CashierShiftFilter = {}) {
    const params = toQueryParams({
      parameter: { pageNumber, pageSize, orderKey: 'OpenedAt', orderDescending: true, filter },
    });
    return this.http.get<PagedApiResponse<CashierShiftDto[]>>(URL, { params }).pipe(unwrapPaged());
  }
}
