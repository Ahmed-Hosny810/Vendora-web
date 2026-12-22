import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, switchMap } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { unwrap } from '../../../../shared/utils/unwrap';
import { StartImageUploadResponse } from '../../../models/catalog/product.dto';

const URL = '/api/v1/ProductImages';

/** The backend wants a file name with an extension that fits the type; it keeps no other part. */
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** A product's images (Catalog service). They are read with the product: ProductsService.getById. */
@Injectable({ providedIn: 'root' })
export class ProductImagesService {
  private readonly http = inject(HttpClient);

  /**
   * Uploads a file as the product's main image and returns the image id. Three steps:
   *  1. start:    the backend checks type and size, and gives a signed Azure address
   *  2. PUT:      the file goes straight to Azure (our login token is not sent there)
   *  3. complete: the backend checks the stored file and saves the image
   */
  uploadMain(productId: string, file: File): Observable<string> {
    return this.start(productId, file).pipe(
      switchMap(({ uploadUrl, uploadSessionId }) =>
        this.sendToAzure(uploadUrl, file).pipe(map(() => uploadSessionId)),
      ),
      switchMap((uploadSessionId) => this.complete(uploadSessionId)),
    );
  }

  delete(imageId: string): Observable<boolean> {
    return this.http.delete<ApiResponse<boolean>>(`${URL}/${imageId}`).pipe(unwrap());
  }

  private start(productId: string, file: File): Observable<StartImageUploadResponse> {
    return this.http
      .post<ApiResponse<StartImageUploadResponse>>(`${URL}/uploads/start`, {
        productId,
        fileName: `image.${EXTENSIONS[file.type]}`,
        contentType: file.type,
        fileSize: file.size,
      })
      .pipe(unwrap());
  }

  private sendToAzure(uploadUrl: string, file: File): Observable<unknown> {
    return this.http.put(uploadUrl, file, {
      headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': file.type },
      responseType: 'text',
    });
  }

  private complete(uploadSessionId: string): Observable<string> {
    return this.http
      .post<ApiResponse<string>>(`${URL}/uploads/complete`, {
        uploadSessionId,
        sortOrder: 0,
        isMain: true,
      })
      .pipe(unwrap());
  }
}
