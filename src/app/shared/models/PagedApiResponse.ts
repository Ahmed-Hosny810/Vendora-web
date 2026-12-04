import { ApiResponse } from './ApiResponse';

/** `data` is the whole page (a list), as in the backend PagedResponse<T>. */
export interface PagedApiResponse<T> extends ApiResponse<T> {
  pageNumber: number;
  pageSize: number;
  totalCount: number;
}
