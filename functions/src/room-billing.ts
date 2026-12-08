export type SharedRoomBillSplitMode = 'split_by_occupants' | 'per_person';

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateFixedSharedRoomCharge(
  perPersonRate: number,
  occupants: number
): number {
  if (!Number.isFinite(perPersonRate) || perPersonRate < 0 ||
      !Number.isInteger(occupants) || occupants < 1) {
    throw new RangeError('A non-negative per-person rate and valid occupant count are required.');
  }
  return roundCurrency(perPersonRate * occupants);
}

export function splitAmountByOccupants(
  totalAmount: number,
  occupantCounts: number[]
): number[] {
  const totalOccupants = occupantCounts.reduce((total, count) => total + count, 0);
  if (!Number.isFinite(totalAmount) || totalAmount <= 0 ||
      occupantCounts.length === 0 ||
      occupantCounts.some((count) => !Number.isInteger(count) || count < 1) ||
      totalOccupants < 1) {
    throw new RangeError('A positive bill amount and valid room occupancy counts are required.');
  }

  let remainingAmount = roundCurrency(totalAmount);
  return occupantCounts.map((count, index) => {
    const share = index === occupantCounts.length - 1
      ? remainingAmount
      : roundCurrency(totalAmount * count / totalOccupants);
    remainingAmount = roundCurrency(remainingAmount - share);
    return share;
  });
}

export function computeSharedRoomBillShares(
  amount: number,
  occupantCounts: number[],
  splitMode: SharedRoomBillSplitMode
): number[] {
  if (splitMode === 'split_by_occupants') {
    return splitAmountByOccupants(amount, occupantCounts);
  }
  if (!Number.isFinite(amount) || amount <= 0 ||
      occupantCounts.length === 0 ||
      occupantCounts.some((count) => !Number.isInteger(count) || count < 1)) {
    throw new RangeError('A positive per-person amount and valid occupant counts are required.');
  }
  return occupantCounts.map((count) => roundCurrency(amount * count));
}

export const UPCOMING_AVAILABILITY_WINDOW_DAYS = 45;

function parseIsoDateUtc(value: unknown): Date | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
    ? parsed
    : null;
}

export function daysBetweenIsoDates(fromDate: string, toDate: string): number | null {
  const from = parseIsoDateUtc(fromDate);
  const to = parseIsoDateUtc(toDate);
  if (!from || !to) {
    return null;
  }
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

export function isWithinUpcomingAvailabilityWindow(
  availableDate: unknown,
  todayDate: string,
  windowDays = UPCOMING_AVAILABILITY_WINDOW_DAYS
): boolean {
  if (typeof availableDate !== 'string') {
    return false;
  }
  const daysUntil = daysBetweenIsoDates(todayDate, availableDate);
  return daysUntil !== null && daysUntil >= 0 && daysUntil <= windowDays;
}
