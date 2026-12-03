/**
 * What every failed API call turns into, so pages handle one shape.
 * `status` is the HTTP status, or 0 when the server answered 200 with succeeded: false.
 */
export class ApiError extends Error {
  constructor(
    message: string | null,
    readonly errors: string[] = [],
    readonly status = 0,
  ) {
    super(message ?? errors[0] ?? 'Request failed');
    this.name = 'ApiError';
  }
}
