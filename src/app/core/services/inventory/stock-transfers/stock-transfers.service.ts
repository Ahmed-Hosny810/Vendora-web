import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../../shared/models/ApiResponse';
import { PagedApiResponse } from '../../../../shared/models/PagedApiResponse';
import { toQueryParams } from '../../../../shared/utils/query-params';
import { Page, unwrap, unwrapPaged } from '../../../../shared/utils/unwrap';
import {
  CreateTransferRequest,
  ReceiveTransferRequest,
  TransferDetailsDto,
  TransferDto,
  TransferFilter,
  TransferStepRequest,
} from '../../../models/inventory/transfer.dto';

const URL = '/api/v1/StockTransfers';

/**
 * Goods moving between branches (Inventory service):
 * draft → requested → approved → dispatched → received.
 */
@Injectable({ providedIn: 'root' })
export class StockTransfersService {
  private readonly http = inject(HttpClient);

  /** One page, newest first. */
  search(
    pageNumber: number,
    pageSize: number,
    filter: TransferFilter = {},
  ): Observable<Page<TransferDto[]>> {
    const params = toQueryParams({
      parameter: { pageNumber, pageSize, orderKey: 'CreatedAt', orderDescending: true, filter },
    });
    return this.http.get<PagedApiResponse<TransferDto[]>>(URL, { params }).pipe(unwrapPaged());
  }

  getById(id: string): Observable<TransferDetailsDto> {
    return this.http.get<ApiResponse<TransferDetailsDto>>(`${URL}/${id}`).pipe(unwrap());
  }

  /** Saves a draft. No stock moves or is held. Returns its id. */
  create(request: CreateTransferRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(URL, request).pipe(unwrap());
  }

  /** Asks for approval. */
  request(step: TransferStepRequest): Observable<string> {
    return this.step('request', step);
  }

  /** Owners and admins only. */
  approve(step: TransferStepRequest): Observable<string> {
    return this.step('approve', step);
  }

  /** The goods leave: the source branch's stock goes down now. */
  dispatch(step: TransferStepRequest): Observable<string> {
    return this.step('dispatch', step);
  }

  /** All or part of the goods arrive: the destination branch's stock goes up. */
  receive(request: ReceiveTransferRequest): Observable<string> {
    return this.step('receive', request);
  }

  /** Only before the goods leave. Owners and admins only. */
  cancel(step: TransferStepRequest): Observable<string> {
    return this.step('cancel', step);
  }

  private step(name: string, body: TransferStepRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>(`${URL}/${name}`, body).pipe(unwrap());
  }
}
