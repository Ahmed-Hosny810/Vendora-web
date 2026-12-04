import { map } from 'rxjs';

import { ApiError } from '../models/ApiError';
import { ApiResponse } from '../models/ApiResponse';
import { PagedApiResponse } from '../models/PagedApiResponse';

/** One page of a list, with the paging fields the backend sent. */
export interface Page<T> {
  items: T;
  pageNumber: number;
  pageSize: number;
  totalCount: number;
}

/**
 * Takes `data` out of the backend envelope. A 200 with `succeeded: false`
 * becomes an ApiError, so the page's error handling runs.
 *
 * @example this.http.get<ApiResponse<PlanDto[]>>('/api/v1/SubscriptionPlans/active').pipe(unwrap())
 */
export function unwrap<T>() {
  return map((response: ApiResponse<T>): T => {
    if (!response.succeeded) {
      throw new ApiError(response.message, response.errors ?? []);
    }
    return response.data;
  });
}

/** Same as unwrap(), but keeps the paging fields. */
export function unwrapPaged<T>() {
  return map((response: PagedApiResponse<T>): Page<T> => {
    if (!response.succeeded) {
      throw new ApiError(response.message, response.errors ?? []);
    }
    return {
      items: response.data,
      pageNumber: response.pageNumber,
      pageSize: response.pageSize,
      totalCount: response.totalCount,
    };
  });
}
