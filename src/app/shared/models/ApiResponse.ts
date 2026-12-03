export interface ApiResponse<T> {
  succeeded: boolean;
  message: string | null;
  data: T;
  errors?: string[] | null;
}
