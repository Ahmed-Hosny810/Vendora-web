// Mirrors Pos.Auth.WebApi/Controllers/V1/AuthenticationController.
// Most endpoints answer with the usual envelope (ApiResponse<string>), except where noted.

/** POST /api/v1/Authentication/Register. The backend requires a password of at least 6 characters. */
export interface RegisterRequest {
  userName: string;
  email: string;
  fullName: string;
  password: string;
  confirmPassword: string;
}

/**
 * GET /api/v1/Authentication/ConfirmEmail: the link in the verification email.
 * These two values go in the query string. Answers ApiResponse<boolean>.
 */
export interface ConfirmEmailQuery {
  userId: string;
  token: string;
}

/**
 * POST /api/v1/Authentication/login.
 * Sets the session cookie on success, which the next /connect/authorize call needs.
 * `returnUrl` must be a local path (starts with "/"), normally the /connect/authorize URL.
 * Answers ApiResponse<LoginRedirect>.
 */
export interface LoginRequest {
  email: string;
  password: string;
  returnUrl: string;
}

/**
 * The data inside the login answer: where the browser goes next, the same local path that was
 * sent as `returnUrl`. Failure is the usual 400 envelope (succeeded: false, message), e.g.
 * a wrong password or an unconfirmed email.
 */
export interface LoginRedirect {
  returnUrl: string;
}

/** POST /api/v1/Authentication/forgot-password. */
export interface ForgotPasswordRequest {
  email: string;
}

/**
 * POST /api/v1/Authentication/reset-password.
 * The backend reads these from the QUERY STRING (not the body), including both passwords.
 * userId and token come from the link in the reset email.
 */
export interface ResetPasswordQuery {
  userId: string;
  token: string;
  newPassword: string;
  confirmNewPassword: string;
}

/**
 * POST /api/v1/Authentication/change-temp-password (signed in).
 * For invited users who must replace the temporary password from their invitation email.
 */
export interface ChangeTempPasswordRequest {
  tempPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

/** POST /api/v1/Authentication/Logout. Plain object, not the envelope. */
export interface LogoutResponse {
  message: string;
}
