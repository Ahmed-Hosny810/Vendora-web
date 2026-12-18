import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { toQueryParams } from '../../../../shared/utils/query-params';
import { unwrap } from '../../../../shared/utils/unwrap';
import { TenantDto, TenantIncludes } from '../../../models/tenant/tenant.dto';

/** The signed-in user's own business (Tenant service). */
@Injectable({ providedIn: 'root' })
export class TenantsService {
  private readonly http = inject(HttpClient);

  /** The nested parts (settings, subscription, usage) are only filled when asked for. */
  getCurrent(includes: TenantIncludes = {}): Observable<TenantDto> {
    return this.http
      .get<ApiResponse<TenantDto>>('/api/v1/Tenants/me', { params: toQueryParams(includes) })
      .pipe(unwrap());
  }
}
