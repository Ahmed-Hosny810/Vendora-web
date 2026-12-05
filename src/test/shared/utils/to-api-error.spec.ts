import { HttpErrorResponse } from '@angular/common/http';
import { ApiError } from '../../../app/shared/models/ApiError';
import { toApiError } from '../../../app/shared/utils/to-api-error';

function failed(error: unknown, status = 400): HttpErrorResponse {
  return new HttpErrorResponse({ error, status });
}

describe('toApiError', () => {
  it('returns an ApiError unchanged', () => {
    const original = new ApiError('x', [], 418);
    expect(toApiError(original)).toBe(original);
  });

  it('reads our camelCase envelope', () => {
    const error = toApiError(
      failed({ succeeded: false, message: 'Tenant activation failed.', errors: ['Reason needed'] }, 400),
    );
    expect(error.message).toBe('Tenant activation failed.');
    expect(error.errors).toEqual(['Reason needed']);
    expect(error.status).toBe(400);
  });

  it('reads the PascalCase envelope written by the error middleware', () => {
    const error = toApiError(
      failed({ Succeeded: false, Message: 'Invalid email or password', Errors: null }, 400),
    );
    expect(error.message).toBe('Invalid email or password');
    expect(error.errors).toEqual([]);
  });

  it('reads ASP.NET validation problems', () => {
    const error = toApiError(
      failed({ title: 'One or more validation errors occurred.', errors: { Email: ['Required'], Name: ['Too long'] } }, 400),
    );
    expect(error.message).toBe('One or more validation errors occurred.');
    expect(error.errors).toEqual(['Required', 'Too long']);
  });

  it('reads the OAuth token endpoint error', () => {
    const error = toApiError(
      failed({ error: 'invalid_grant', error_description: 'The refresh token is invalid.' }, 400),
    );
    expect(error.message).toBe('The refresh token is invalid.');
    expect(error.status).toBe(400);
  });

  it('keeps the real status when the body is not JSON', () => {
    const error = toApiError(failed('<html>Bad gateway</html>', 502));
    expect(error.status).toBe(502);
    expect(error.message).toBe('Request failed');
  });

  it('wraps anything else', () => {
    expect(toApiError(new Error('boom')).message).toBe('boom');
    expect(toApiError('weird')).toBeInstanceOf(ApiError);
  });
});
