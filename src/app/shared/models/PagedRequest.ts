/**
 * Paging and sorting that every backend list endpoint accepts (RequestParameter<TOrderKey>).
 * pageSize defaults to 10 and is capped at 50 by the backend; pageNumber starts at 1.
 */
export interface PagedRequest<TOrderKey extends string> {
  pageNumber?: number;
  pageSize?: number;
  orderKey?: TOrderKey;
  orderDescending?: boolean;
}
