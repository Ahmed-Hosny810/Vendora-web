import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { PagedApiResponse } from '../../../../shared/models/PagedApiResponse';
import { toQueryParams } from '../../../../shared/utils/query-params';
import { Page, unwrapPaged } from '../../../../shared/utils/unwrap';
import { StockMovementDto, StockMovementFilter } from '../../../models/inventory/stock.dto';

const URL = '/api/v1/StockMovements';

/** The history of stock changes (Inventory service). Read only. */
@Injectable({ providedIn: 'root' })
export class StockMovementsService {
  private readonly http = inject(HttpClient);

  /** One page, newest first. */
  search(
    pageNumber: number,
    pageSize: number,
    filter: StockMovementFilter,
  ): Observable<Page<StockMovementDto[]>> {
    const params = toQueryParams({
      parameter: { pageNumber, pageSize, orderKey: 'CreatedAt', orderDescending: true, filter },
    });
    return this.http.get<PagedApiResponse<StockMovementDto[]>>(URL, { params }).pipe(unwrapPaged());
  }
}
