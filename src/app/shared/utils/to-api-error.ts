import { HttpErrorResponse } from '@angular/common/http';

import { ApiError } from '../models/ApiError';

type Body = Record<string, unknown>;

const isObject = (value: unknown): value is Body => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

/**
 * Turns whatever a failed call threw into an ApiError, so pages handle one shape.
 * Safe to call on something that is already an ApiError.
 *
 * Failed responses come in several shapes, and this reads all of them:
 *  - our envelope, camelCase (controllers):     { succeeded, message, errors: [...] }
 *  - our envelope, PascalCase (error middleware): { Succeeded, Message, Errors: [...] }
 *  - ASP.NET validation:                        { title, errors: { field: [...] } }
 *  - the OAuth token endpoint:                  { error, error_description }
 */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (error instanceof HttpErrorResponse) {
    const body: Body = isObject(error.error) ? error.error : {};
    const message =
      [body['message'], body['Message'], body['error_description'], body['title'], body['error']].find(
        isText,
      ) ?? null;
    return new ApiError(message, readErrors(body['errors'] ?? body['Errors']), error.status);
  }

  return new ApiError(error instanceof Error ? error.message : null);
}

function readErrors(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter(isText);
  if (isObject(raw)) return Object.values(raw).flat().filter(isText); // { field: ['msg'] }
  return [];
}
