import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { unwrap } from '../../../../shared/utils/unwrap';
import { SaveTaxRateRequest, TaxRateDto } from '../../../models/catalog/catalog.dto';

const URL = '/api/v1/TaxRates';

/** The business's tax rates (Catalog service). The backend does not page this list. */
@Injectable({ providedIn: 'root' })
export class TaxRatesService {
  private readonly http = inject(HttpClient);

  list(): Observable<TaxRateDto[]> {
    return this.http.get<ApiResponse<TaxRateDto[]>>(URL).pipe(unwrap());
  }

  /** Returns the new tax rate id. Saving with isDefault makes the others non-default. */
  create(request: SaveTaxRateRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(URL, request).pipe(unwrap());
  }

  update(taxRateId: string, request: SaveTaxRateRequest): Observable<string> {
    return this.http.put<ApiResponse<string>>(URL, { taxRateId, ...request }).pipe(unwrap());
  }

  activate(taxRateId: string): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(`${URL}/activate`, { taxRateId }).pipe(unwrap());
  }

  /** The default rate cannot be deactivated: set another default first. */
  deactivate(taxRateId: string): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(`${URL}/deactivate`, { taxRateId }).pipe(unwrap());
  }
}
