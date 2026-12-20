import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { unwrap } from '../../../../shared/utils/unwrap';
import { BranchDto, SaveBranchRequest } from '../../../models/branch/branch.dto';

const URL = '/api/v1/Branches';

/** The business's branches (Branch service, owners and admins). */
@Injectable({ providedIn: 'root' })
export class BranchesService {
  private readonly http = inject(HttpClient);

  list(): Observable<BranchDto[]> {
    return this.http.get<ApiResponse<BranchDto[]>>(URL).pipe(unwrap());
  }

  getById(branchId: string): Observable<BranchDto> {
    return this.http.get<ApiResponse<BranchDto>>(`${URL}/${branchId}`).pipe(unwrap());
  }

  /** Returns the new branch id. Fails when the plan's branch limit is reached. */
  create(request: SaveBranchRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(URL, request).pipe(unwrap());
  }

  update(branchId: string, request: SaveBranchRequest): Observable<string> {
    return this.http.put<ApiResponse<string>>(`${URL}/${branchId}`, request).pipe(unwrap());
  }

  activate(branchId: string): Observable<string> {
    return this.http.post<ApiResponse<string>>(`${URL}/${branchId}/activate`, null).pipe(unwrap());
  }

  deactivate(branchId: string): Observable<string> {
    return this.http
      .post<ApiResponse<string>>(`${URL}/${branchId}/deactivate`, null)
      .pipe(unwrap());
  }

  /** Makes this branch the main one (the previous main branch stops being main). */
  setMain(branchId: string): Observable<string> {
    return this.http
      .post<ApiResponse<string>>(`${URL}/set-main`, null, { params: { branchId } })
      .pipe(unwrap());
  }
}
