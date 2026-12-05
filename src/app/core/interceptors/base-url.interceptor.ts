import { HttpInterceptorFn } from '@angular/common/http';

import { apiBaseUrl } from './gateway-url';

/**
 * Sends every request whose path starts with "/api/" (or "/connect/", the token endpoint)
 * to the gateway. Services write '/api/v1/employees'; this adds the gateway address in front.
 * Anything else (full https:// URLs, assets, translation files) is left alone.
 */
export const baseUrlInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/') && !req.url.startsWith('/connect/')) {
    return next(req);
  }

  return next(
    req.clone({
      url: `${apiBaseUrl}${req.url}`,
    }),
  );
};
