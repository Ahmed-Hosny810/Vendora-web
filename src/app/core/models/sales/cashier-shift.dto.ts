/** CashierShiftDto: one cashier, on one terminal, from opening cash to counted cash. */
export interface CashierShiftDto {
  id: string;
  branchId: string;
  terminalId: string;
  cashierUserId: string;
  openingCash: number;
  /** What was counted. null while open, like the expected cash and the difference. */
  closingCash: number | null;
  expectedCash: number | null;
  difference: number | null;
  status: CashierShiftStatus;
  openedAt: string;
  closedAt: string | null;
  closedByUserId: string | null;
  updatedAt: string | null;
  rowVersion: string;
}

export type CashierShiftStatus = 'Open' | 'Closed';

/** CashierShiftSummaryDto: a shift's money, up to now or as it was closed (owners and admins). */
export interface CashierShiftSummaryDto {
  shiftId: string;
  cashReceipts: number;
  cashRefunds: number;
  totalSalesAmount: number;
  nonCashReceipts: number;
  expectedCash: number;
}

/** OpenCashierShiftCommand */
export interface OpenCashierShiftRequest {
  branchId: string;
  terminalId: string;
  openingCash: number;
}

/** CloseCashierShiftCommand */
export interface CloseCashierShiftRequest {
  shiftId: string;
  closingCash: number;
  /** false: a count below the expected cash is refused first, so the cashier can count again. */
  confirmShortage: boolean;
  /** The version the user saw. */
  rowVersion: string;
}

/** CloseCashierShiftResult */
export interface CloseCashierShiftResult {
  shiftId: string;
  openingCash: number;
  expectedCash: number;
  closingCash: number;
  difference: number;
  closedAt: string;
}

/** CashierShiftFilter */
export interface CashierShiftFilter {
  branchId?: string;
  /** Opened at or after this time (ISO, UTC). */
  fromUtc?: string;
}
