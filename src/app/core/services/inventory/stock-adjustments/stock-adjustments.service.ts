import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { unwrap } from '../../../../shared/utils/unwrap';
import { QuickAdjustmentRequest } from '../../../models/inventory/stock.dto';

const URL = '/api/v1/StockAdjustments';

/** Changes to stock that are not sales or returns (Inventory service). */
@Injectable({ providedIn: 'root' })
export class StockAdjustmentsService {
  private readonly http = inject(HttpClient);

  /** Changes one item's stock in one step. Owners and admins only. Returns the adjustment id. */
  quick(request: QuickAdjustmentRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(`${URL}/quick`, request).pipe(unwrap());
  }
}
