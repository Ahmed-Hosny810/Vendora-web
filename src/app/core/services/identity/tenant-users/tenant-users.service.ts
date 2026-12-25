import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { unwrap } from '../../../../shared/utils/unwrap';
import { UserNamesRequest, UserNamesResponse } from '../../../models/identity/tenant-user.dto';

const URL = '/api/v1/tenant-users';

/** The people who work in the business (Identity service, owners and admins). */
@Injectable({ providedIn: 'root' })
export class TenantUsersService {
  private readonly http = inject(HttpClient);

  /** Full names by user id. Ids that were not found are missing. */
  names(userIds: string[]): Observable<UserNamesResponse> {
    const request: UserNamesRequest = { userIds };
    return this.http.post<ApiResponse<UserNamesResponse>>(`${URL}/names`, request).pipe(unwrap());
  }
}
