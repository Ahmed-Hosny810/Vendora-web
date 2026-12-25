import {
  CreatePaymentMethodRequest,
  PaymentMethodDto,
  UpdatePaymentMethodRequest,
} from '../../core/models/sales/payment-method.dto';
import {
  PaymentMethod,
  PaymentMethodForm,
} from '../../features/payment-methods/payment-methods.models';

export function toPaymentMethod(dto: PaymentMethodDto): PaymentMethod {
  return {
    id: dto.id,
    name: dto.name,
    code: dto.code,
    isCash: dto.isCash,
    requiresReference: dto.requiresReferenceNumber,
    sortOrder: dto.sortOrder,
    active: dto.isActive,
    rowVersion: dto.rowVersion,
  };
}

export function toCreatePaymentMethodRequest(
  form: PaymentMethodForm,
  sortOrder: number,
): CreatePaymentMethodRequest {
  return {
    name: form.name.trim(),
    code: form.code.trim().toUpperCase(),
    isCash: form.isCash,
    // Cash has no reference to type.
    requiresReferenceNumber: form.requiresReference && !form.isCash,
    sortOrder,
  };
}

/** The method as it is, with the form's changes and its on/off state. */
export function toUpdatePaymentMethodRequest(
  method: PaymentMethod,
  form: PaymentMethodForm = method,
  active = method.active,
): UpdatePaymentMethodRequest {
  return {
    ...toCreatePaymentMethodRequest(form, method.sortOrder),
    paymentMethodId: method.id,
    isActive: active,
    rowVersion: method.rowVersion,
  };
}
