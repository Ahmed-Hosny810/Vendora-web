import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { unwrap } from '../../../../shared/utils/unwrap';
import { PosTerminalDto, PosTerminalRequest } from '../../../models/branch/branch.dto';

const URL = '/api/v1/PosTerminals';

/**
 * The POS terminals of a branch (Branch service, owners and admins).
 * The backend reads `branchId` and `terminalId` from the query string, not the path.
 */
@Injectable({ providedIn: 'root' })
export class PosTerminalsService {
  private readonly http = inject(HttpClient);

  listByBranch(branchId: string): Observable<PosTerminalDto[]> {
    return this.http
      .get<ApiResponse<PosTerminalDto[]>>(URL, { params: { branchId } })
      .pipe(unwrap());
  }

  /** Returns the new terminal id. */
  create(branchId: string, request: PosTerminalRequest): Observable<string> {
    return this.http
      .post<ApiResponse<string>>(URL, request, { params: { branchId } })
      .pipe(unwrap());
  }

  update(branchId: string, terminalId: string, request: PosTerminalRequest): Observable<string> {
    return this.http
      .put<ApiResponse<string>>(URL, request, { params: { branchId, terminalId } })
      .pipe(unwrap());
  }

  activate(branchId: string, terminalId: string): Observable<string> {
    return this.http
      .post<ApiResponse<string>>(`${URL}/activate`, null, { params: { branchId, terminalId } })
      .pipe(unwrap());
  }

  deactivate(branchId: string, terminalId: string): Observable<string> {
    return this.http
      .post<ApiResponse<string>>(`${URL}/deactivate`, null, { params: { branchId, terminalId } })
      .pipe(unwrap());
  }
}
