import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { PagedApiResponse } from '../../../../shared/models/PagedApiResponse';
import { toQueryParams } from '../../../../shared/utils/query-params';
import { Page, unwrap, unwrapPaged } from '../../../../shared/utils/unwrap';
import {
  OpeningStockRequest,
  StockFilter,
  StockListItemDto,
  StockSummaryDto,
  StockThresholdRequest,
} from '../../../models/inventory/stock.dto';

const URL = '/api/v1/StockBalances';

/** What is on hand, per branch (Inventory service). */
@Injectable({ providedIn: 'root' })
export class StockBalancesService {
  private readonly http = inject(HttpClient);

  /** One page of items by name. The backend caps a page at 50 rows. */
  search(
    pageNumber: number,
    pageSize: number,
    filter: StockFilter = {},
  ): Observable<Page<StockListItemDto[]>> {
    const params = toQueryParams({
      parameter: { pageNumber, pageSize, orderKey: 'ProductName', filter },
    });
    return this.http.get<PagedApiResponse<StockListItemDto[]>>(URL, { params }).pipe(unwrapPaged());
  }

  summary(branchId: string): Observable<StockSummaryDto> {
    return this.http
      .get<ApiResponse<StockSummaryDto>>(`${URL}/summary`, { params: { branchId } })
      .pipe(unwrap());
  }

  /** The first count of an item at a branch. Fails when it was already counted there. */
  addOpeningStock(request: OpeningStockRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(`${URL}/opening-stock`, request).pipe(unwrap());
  }

  /** Changes when an item counts as low. Fails when its stock changed since it was loaded. */
  updateThreshold(request: StockThresholdRequest): Observable<string> {
    return this.http.put<ApiResponse<string>>(`${URL}/threshold`, request).pipe(unwrap());
  }
}
