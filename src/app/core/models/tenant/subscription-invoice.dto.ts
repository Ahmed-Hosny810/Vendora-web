// Mirrors Pos.tenant.Application/Features/SubscriptionInvoices.
import { PagedRequest } from '../../../shared/models/PagedRequest';
import { InvoiceStatus } from './tenant-statuses';

/** SubscriptionInvoiceDto. */
export interface SubscriptionInvoiceDto {
  id: string;
  tenantId: string;
  tenantSubscriptionId: string;
  invoiceNumber: string;
  periodStart: string;
  periodEnd: string;
  total: number;
  status: InvoiceStatus;
  dueDate: string;
  paidAt: string | null;
}

/** CreateSubscriptionInvoiceCommand (platform admins). */
export interface CreateSubscriptionInvoiceRequest {
  tenantId: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
}

export type SubscriptionInvoiceOrderKey =
  | 'DueDate'
  | 'CreatedAt'
  | 'PeriodStart'
  | 'PeriodEnd'
  | 'Total'
  | 'Status';

/**
 * GetAllTenantInvoicesQueryParameter (query string). The backend reads the filter as
 * `filter.status=...`, so the service has to write those dotted keys.
 */
export interface SubscriptionInvoiceQuery extends PagedRequest<SubscriptionInvoiceOrderKey> {
  filter?: {
    status?: InvoiceStatus;
    dueDate?: string;
    periodStartFrom?: string;
  };
}
