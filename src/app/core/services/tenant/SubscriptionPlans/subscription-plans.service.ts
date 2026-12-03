import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../../../../shared/models/ApiResponse';
import {
  CreateSubscriptionPlanRequest,
  SubscriptionPlanDto,
  UpdateSubscriptionPlanRequest,
} from '../../../models/tenant/subscription-plan.dto';
import { unwrap } from '../../../../shared/utils/unwrap';

@Injectable({
  providedIn: 'root',
})
export class SubscriptionPlansService {
  private readonly http = inject(HttpClient);

  getActivePlans(): Observable<SubscriptionPlanDto[]> {
    return this.http
      .get<ApiResponse<SubscriptionPlanDto[]>>('/api/v1/SubscriptionPlans/active')
      .pipe(unwrap());
  }

  getPlanById(id: string): Observable<SubscriptionPlanDto> {
    return this.http
      .get<ApiResponse<SubscriptionPlanDto>>(`/api/v1/SubscriptionPlans/${id}`)
      .pipe(unwrap());
  }

  getPlanByCode(code: string): Observable<SubscriptionPlanDto> {
    return this.http
      .get<ApiResponse<SubscriptionPlanDto>>(
        `/api/v1/SubscriptionPlans/by-code/${encodeURIComponent(code)}`,
      )
      .pipe(unwrap());
  }

  add(req: CreateSubscriptionPlanRequest): Observable<string> {
    return this.http.post<ApiResponse<string>>('/api/v1/SubscriptionPlans', req).pipe(unwrap());
  }

  update(req: UpdateSubscriptionPlanRequest): Observable<string> {
    return this.http
      .put<ApiResponse<string>>(`/api/v1/SubscriptionPlans/${req.id}`, req)
      .pipe(unwrap());
  }

  delete(id: string): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`/api/v1/SubscriptionPlans/${id}`).pipe(unwrap());
  }
}
