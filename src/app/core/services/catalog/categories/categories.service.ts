import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { PagedApiResponse } from '../../../../shared/models/PagedApiResponse';
import { fetchAllPages, MAX_PAGE_SIZE } from '../../../../shared/utils/fetch-all-pages';
import { Page, unwrap, unwrapPaged } from '../../../../shared/utils/unwrap';
import { CategoryDto, SaveCategoryRequest } from '../../../models/catalog/catalog.dto';

const URL = '/api/v1/Categories';

/** Product categories (Catalog service). */
@Injectable({ providedIn: 'root' })
export class CategoriesService {
  private readonly http = inject(HttpClient);

  /**
   * One page, in the backend's default order (sort order). The search body is wrapped in
   * `parameter`, and no `orderKey` is sent: the backend has no string-enum converter.
   */
  search(pageNumber: number, pageSize = MAX_PAGE_SIZE): Observable<Page<CategoryDto[]>> {
    return this.http
      .post<PagedApiResponse<CategoryDto[]>>(`${URL}/search`, { parameter: { pageNumber, pageSize } })
      .pipe(unwrapPaged());
  }

  /** Every category, active or not. */
  listAll(): Observable<CategoryDto[]> {
    return fetchAllPages((page) => this.search(page));
  }

  /** Returns the new category id. */
  create(request: SaveCategoryRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(URL, request).pipe(unwrap());
  }

  update(categoryId: string, request: SaveCategoryRequest): Observable<string> {
    return this.http.put<ApiResponse<string>>(`${URL}/${categoryId}`, request).pipe(unwrap());
  }

  activate(categoryId: string): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(`${URL}/activate`, { categoryId }).pipe(unwrap());
  }

  deactivate(categoryId: string): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(`${URL}/deactivate`, { categoryId }).pipe(unwrap());
  }
}
