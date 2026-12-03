import { ApiResponse } from './ApiResponse';

export interface PagedApiResponse<T> extends ApiResponse<T> {
  pageNumber: number;
  pageSize: number;
  totalCount: number;
}
