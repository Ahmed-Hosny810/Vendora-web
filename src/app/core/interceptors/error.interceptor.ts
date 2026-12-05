import { HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

import { toApiError } from '../../shared/utils/to-api-error';
import { isGatewayUrl } from './gateway-url';

/**
 * Turns every failed call to the gateway into an ApiError, with the real HTTP status,
 * so the token interceptor and the pages handle one error shape.
 * Must be registered AFTER the token interceptor, so it sees the response first.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isGatewayUrl(req.url)) {
    return next(req);
  }
  return next(req).pipe(catchError((error) => throwError(() => toApiError(error))));
};
