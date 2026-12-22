import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { unwrap } from '../../../../shared/utils/unwrap';
import { SaveVariantRequest } from '../../../models/catalog/product.dto';

const URL = '/api/v1/ProductVariants';

/** A product's variants (Catalog service). They are read with the product: ProductsService.getById. */
@Injectable({ providedIn: 'root' })
export class ProductVariantsService {
  private readonly http = inject(HttpClient);

  /** Returns the new variant id. */
  create(productId: string, request: SaveVariantRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(URL, { productId, ...request }).pipe(unwrap());
  }

  update(variantId: string, request: SaveVariantRequest): Observable<string> {
    return this.http.put<ApiResponse<string>>(URL, { variantId, ...request }).pipe(unwrap());
  }

  activate(variantId: string): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(`${URL}/activate`, { variantId }).pipe(unwrap());
  }

  deactivate(variantId: string): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(`${URL}/deactivate`, { variantId }).pipe(unwrap());
  }
}
