import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { PagedApiResponse } from '../../../../shared/models/PagedApiResponse';
import { Page, unwrap, unwrapPaged } from '../../../../shared/utils/unwrap';
import {
  ProductDto,
  ProductFilter,
  ProductListItemDto,
  SaveProductRequest,
} from '../../../models/catalog/product.dto';

const URL = '/api/v1/Products';

/** Products (Catalog service). */
@Injectable({ providedIn: 'root' })
export class ProductsService {
  private readonly http = inject(HttpClient);

  /**
   * One page of products, in the backend's default order (creation date). No `orderKey`
   * is sent: the backend has no string-enum converter. It caps a page at 50 rows.
   */
  search(
    pageNumber: number,
    pageSize: number,
    filter: ProductFilter = {},
  ): Observable<Page<ProductListItemDto[]>> {
    return this.http
      .post<PagedApiResponse<ProductListItemDto[]>>(`${URL}/search`, {
        parameter: { pageNumber, pageSize, filter },
      })
      .pipe(unwrapPaged());
  }

  /** One product with its variants and images. */
  getById(productId: string): Observable<ProductDto> {
    return this.http.get<ApiResponse<ProductDto>>(`${URL}/${productId}`).pipe(unwrap());
  }

  /** Returns the new product id. Fails when the plan's product limit is reached. */
  create(request: SaveProductRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(URL, request).pipe(unwrap());
  }

  update(productId: string, request: SaveProductRequest): Observable<string> {
    return this.http.put<ApiResponse<string>>(URL, { productId, ...request }).pipe(unwrap());
  }

  activate(productId: string): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(`${URL}/activate`, { productId }).pipe(unwrap());
  }

  deactivate(productId: string): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(`${URL}/deactivate`, { productId }).pipe(unwrap());
  }
}
