import {
  CashierShiftDto,
  CashierShiftSummaryDto,
  CloseCashierShiftResult,
} from '../../core/models/sales/cashier-shift.dto';
import { ShiftNames } from '../../features/shifts/shift-names';
import { Shift, ShiftTotals } from '../../features/shifts/shifts.models';
import { asUtc } from '../utils/as-utc';

export function toShift(dto: CashierShiftDto, names: ShiftNames): Shift {
  return {
    id: dto.id,
    branchName: names.branch(dto.branchId),
    terminalName: names.terminal(dto.terminalId),
    cashierName: names.cashier(dto.cashierUserId),
    openedAt: new Date(asUtc(dto.openedAt)),
    closedAt: dto.closedAt ? new Date(asUtc(dto.closedAt)) : null,
    openingCash: dto.openingCash,
    expectedCash: dto.expectedCash,
    countedCash: dto.closingCash,
    rowVersion: dto.rowVersion,
  };
}

/** The shift that was just closed. */
export function toClosedShift(shift: Shift, result: CloseCashierShiftResult): Shift {
  return {
    ...shift,
    closedAt: new Date(asUtc(result.closedAt)),
    expectedCash: result.expectedCash,
    countedCash: result.closingCash,
  };
}

export function toShiftTotals(dto: CashierShiftSummaryDto): ShiftTotals {
  return {
    sales: dto.totalSalesAmount,
    cashReceipts: dto.cashReceipts,
    cashRefunds: dto.cashRefunds,
    nonCash: dto.nonCashReceipts,
    expectedCash: dto.expectedCash,
  };
}
