/** A shift, open or closed. */
export interface Shift {
  id: string;
  branchName: string;
  terminalName: string;
  cashierName: string;
  openedAt: Date;
  /** null while open, like the expected and counted cash. */
  closedAt: Date | null;
  openingCash: number;
  /** What should be in the drawer: opening cash + cash sales − cash refunds. */
  expectedCash: number | null;
  countedCash: number | null;
  /** Sent back when closing, so a shift that changed meanwhile isn't closed blindly. */
  rowVersion: string;
}

/** A shift's money, up to now or as it was closed. Owners and admins only. */
export interface ShiftTotals {
  /** All payment methods. */
  sales: number;
  /** Cash taken and kept (after change given). */
  cashReceipts: number;
  /** Cash paid back for refunds on this shift (a positive number). */
  cashRefunds: number;
  /** Card, wallet…: not in the drawer. */
  nonCash: number;
  expectedCash: number;
}

/** What the open-shift form sends. */
export interface OpenShiftForm {
  branchId: string;
  terminalId: string;
  /** null: nothing typed. */
  openingCash: number | null;
}

/**
 * - 'terminalBusy': another shift uses this terminal
 * - 'terminalGone': the terminal or its branch was turned off
 * - 'alreadyOpen': I already have an open shift
 */
export type OpenShiftError = 'terminalBusy' | 'terminalGone' | 'alreadyOpen' | 'failed';

/**
 * - 'short': less cash than expected; count again or confirm
 * - 'unfinished': a sale on this shift isn't paid or completed yet
 * - 'changed': the shift changed or was closed meanwhile
 */
export type CloseShiftError = 'short' | 'unfinished' | 'changed' | 'failed';

/** The periods the shift history can show. */
export type ShiftPeriod = 'today' | 'week' | 'month';

export type CashDiffKind = 'balanced' | 'shortage' | 'overage';

/** 0 or more, with at most two decimals. */
export function isCashAmount(value: number | null): value is number {
  return value !== null && value >= 0 && round2(value) === value;
}

/** The first moment of a period: today, or today and the days before it (local time). */
export function periodStart(period: ShiftPeriod, now = new Date()): Date {
  const daysBack = { today: 0, week: 6, month: 29 }[period];
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysBack);
}

export function diffKind(diff: number): CashDiffKind {
  if (Math.abs(diff) < 0.005) return 'balanced';
  return diff < 0 ? 'shortage' : 'overage';
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** 1234.5 → "1,234.50" (always Latin digits, like the receipts). */
export function formatCash(value: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 50 → "+50.00", -50 → "−50.00" (a real minus sign). */
export function formatSigned(value: number): string {
  if (Math.abs(value) < 0.005) return '0.00';
  return (value < 0 ? '−' : '+') + formatCash(Math.abs(value));
}

/** "09:02" */
export function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** "21/11 18:11" */
export function formatDayTime(date: Date): string {
  const day = date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' });
  return `${day} ${formatTime(date)}`;
}

/** Counted − expected, or null while the shift is open. */
export function shiftDiff(s: {
  expectedCash: number | null;
  countedCash: number | null;
}): number | null {
  if (s.expectedCash === null || s.countedCash === null) return null;
  return round2(s.countedCash - s.expectedCash);
}

/** 8 hours 10 minutes → "8:10". Same in both languages (letters between numbers jumble in Arabic). */
export function formatDuration(from: Date, to: Date): string {
  const minutes = Math.max(0, Math.round((to.getTime() - from.getTime()) / 60_000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}
