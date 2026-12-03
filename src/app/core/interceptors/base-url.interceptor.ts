import { HttpInterceptorFn } from '@angular/common/http';

import { environment } from '../../../envs/environment';

const apiBaseUrl = environment.apiUrl.replace(/\/+$/, '');

/**
 * Sends every request whose path starts with "/api/" to the gateway.
 * Services write '/api/v1/employees'; this adds the gateway address in front.
 * Anything else (full https:// URLs, assets, translation files) is left alone.
 */
export const baseUrlInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) {
    return next(req);
  }

  return next(
    req.clone({
      url: `${apiBaseUrl}${req.url}`,
    }),
  );
};
