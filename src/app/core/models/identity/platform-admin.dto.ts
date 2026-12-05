// Mirrors Pos.Auth.WebApi/Controllers/V1/PlatformAdminsController and the platform
// part of AuthenticationController (platform staff only, not used by the customer app).
import { PlatformRole } from './identity-types';

/** POST /api/v1/platform-admins. */
export interface CreatePlatformAdminRequest {
  fullName: string;
  userName: string;
  email: string;
  role: PlatformRole;
}

/** CreatePlatformAdminResult. */
export interface CreatePlatformAdminResult {
  email: string;
  role: PlatformRole;
}

/** POST /api/v1/platform-admins/deactivate-users. */
export interface DeactivateUserRequest {
  userId: string;
}
