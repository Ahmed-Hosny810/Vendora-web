import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { baseUrlInterceptor } from '../../../../app/core/interceptors/base-url.interceptor';
import { errorInterceptor } from '../../../../app/core/interceptors/error.interceptor';
import { tokenInterceptor } from '../../../../app/core/interceptors/token.interceptor';
import { TokenResponse } from '../../../../app/core/models/identity/token.dto';
import { ProductImagesService } from '../../../../app/core/services/catalog/product-images/product-images.service';
import { TokenStoreService } from '../../../../app/core/services/identity/token-store/token-store.service';

const ok = (data: unknown) => ({ succeeded: true, data });
const AZURE = 'https://vendora.blob.core.windows.net/product-images/a.jpg?sig=x';
const file = new File(['abc'], 'photo.jfif', { type: 'image/jpeg' });

describe('ProductImagesService.uploadMain', () => {
  let http: HttpTestingController;
  let imageId: string | undefined;
  let failed: boolean;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        // The real interceptors: they must leave the Azure call alone.
        provideHttpClient(withInterceptors([baseUrlInterceptor, tokenInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    TestBed.inject(TokenStoreService).save({ access_token: 'secret', expires_in: 3600 } as TokenResponse);
    http = TestBed.inject(HttpTestingController);
    imageId = undefined;
    failed = false;
    TestBed.inject(ProductImagesService)
      .uploadMain('p-1', file)
      .subscribe({ next: (id) => (imageId = id), error: () => (failed = true) });
  });

  afterEach(() => {
    http.verify();
    TestBed.inject(TokenStoreService).clear();
  });

  const start = () => http.expectOne((r) => r.url.endsWith('/api/v1/ProductImages/uploads/start'));

  it('starts, sends the file to Azure without our token, then completes', () => {
    const first = start();
    expect(first.request.headers.get('Authorization')).toBe('Bearer secret');
    expect(first.request.body).toEqual({
      productId: 'p-1',
      fileName: 'image.jpg',
      contentType: 'image/jpeg',
      fileSize: 3,
    });
    first.flush(ok({ uploadSessionId: 's-1', uploadUrl: AZURE, expiresAt: '' }));

    const put = http.expectOne(AZURE);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toBe(file);
    expect(put.request.headers.has('Authorization')).toBe(false);
    expect(put.request.headers.get('x-ms-blob-type')).toBe('BlockBlob');
    expect(put.request.headers.get('Content-Type')).toBe('image/jpeg');
    put.flush('');

    const complete = http.expectOne((r) => r.url.endsWith('/uploads/complete'));
    expect(complete.request.body).toEqual({ uploadSessionId: 's-1', sortOrder: 0, isMain: true });
    complete.flush(ok('i-1'));
    expect(imageId).toBe('i-1');
  });

  it('does not complete when Azure refuses the file', () => {
    start().flush(ok({ uploadSessionId: 's-1', uploadUrl: AZURE, expiresAt: '' }));
    http.expectOne(AZURE).flush('', { status: 403, statusText: 'Forbidden' });
    expect(failed).toBe(true);
  });
});
