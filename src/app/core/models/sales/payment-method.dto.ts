/** PaymentMethodDto: a way customers can pay the shop. */
export interface PaymentMethodDto {
  id: string;
  name: string;
  /** Upper-cased by the backend. */
  code: string;
  isActive: boolean;
  /** Counts in the cash drawer and gives change. Can't change once it was used. */
  isCash: boolean;
  /** A payment without a reference is refused. When false it can still have one. */
  requiresReferenceNumber: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string | null;
  rowVersion: string;
}

/** CreatePaymentMethodCommand */
export interface CreatePaymentMethodRequest {
  name: string;
  code: string;
  isCash: boolean;
  requiresReferenceNumber: boolean;
  sortOrder: number;
}

/** UpdatePaymentMethodCommand: every field is sent, changed or not. */
export interface UpdatePaymentMethodRequest extends CreatePaymentMethodRequest {
  paymentMethodId: string;
  isActive: boolean;
  /** The version the user saw. */
  rowVersion: string;
}
