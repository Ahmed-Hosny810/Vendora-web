import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { PagedApiResponse } from '../../../../shared/models/PagedApiResponse';
import { fetchAllPages, MAX_PAGE_SIZE } from '../../../../shared/utils/fetch-all-pages';
import { Page, unwrap, unwrapPaged } from '../../../../shared/utils/unwrap';
import { SaveUnitRequest, UnitDto } from '../../../models/catalog/catalog.dto';

const URL = '/api/v1/Units';

/** Units of measure: the built-in ones plus the business's own (Catalog service). */
@Injectable({ providedIn: 'root' })
export class UnitsService {
  private readonly http = inject(HttpClient);

  search(pageNumber: number, pageSize = MAX_PAGE_SIZE): Observable<Page<UnitDto[]>> {
    return this.http
      .post<PagedApiResponse<UnitDto[]>>(`${URL}/search`, { parameter: { pageNumber, pageSize } })
      .pipe(unwrapPaged());
  }

  listAll(): Observable<UnitDto[]> {
    return fetchAllPages((page) => this.search(page));
  }

  /** Returns the new unit id. */
  create(request: SaveUnitRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(URL, request).pipe(unwrap());
  }

  /** Only the business's own units can be changed, not the built-in ones. */
  update(unitId: string, request: SaveUnitRequest): Observable<string> {
    return this.http.put<ApiResponse<string>>(URL, { unitId, ...request }).pipe(unwrap());
  }
}
