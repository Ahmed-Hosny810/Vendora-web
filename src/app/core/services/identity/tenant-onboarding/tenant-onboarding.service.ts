import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { unwrap } from '../../../../shared/utils/unwrap';
import {
  CreateTenantOnboardingRequest,
  CreateTenantResult,
} from '../../../models/identity/tenant-onboarding.dto';

/** Identity's TenantOnboardingController (PendingTenant users only). */
@Injectable({ providedIn: 'root' })
export class TenantOnboardingService {
  private readonly http = inject(HttpClient);

  /** Creates the user's business. The user becomes a Tenant owner; refresh the tokens afterwards. */
  create(req: CreateTenantOnboardingRequest) {
    return this.http
      .post<ApiResponse<CreateTenantResult>>('/api/v1/tenant-onboarding', req)
      .pipe(unwrap());
  }
}
