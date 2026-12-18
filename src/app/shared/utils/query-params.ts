import { HttpParams } from '@angular/common/http';

/**
 * Turns a query object into HttpParams the way the backend binds it: nested objects become
 * dotted keys (`{ filter: { status: 'Unpaid' } }` -> `filter.status=Unpaid`), and undefined or
 * null values are left out.
 */
export function toQueryParams(query: object | undefined): HttpParams {
  let params = new HttpParams();

  const add = (prefix: string, value: unknown): void => {
    if (value === undefined || value === null) return;
    if (typeof value === 'object') {
      for (const [key, inner] of Object.entries(value)) {
        add(prefix ? `${prefix}.${key}` : key, inner);
      }
      return;
    }
    params = params.set(prefix, String(value));
  };

  add('', query);
  return params;
}
