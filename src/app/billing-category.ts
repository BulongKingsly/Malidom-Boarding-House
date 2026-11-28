export const BILL_CATEGORIES = [
  'Rent',
  'Utilities',
  'Internet Fees',
  'Penalties',
  'Additional Charges'
] as const;

export type BillCategory = typeof BILL_CATEGORIES[number];

export interface BillDescriptionPopup {
  category: BillCategory;
  description: string;
  originalAmount?: number;
  overdueSurcharge?: number;
  surchargeApplicable?: boolean;
  totalAmountDue?: number;
  balanceDue?: number;
  status?: string;
  dueDate?: string;
}

export interface OverdueSurchargeBillLike {
  category?: unknown;
  description?: string;
  status?: unknown;
  dueDate?: string;
  amount?: number;
  amountPaid?: number;
  balanceDue?: number;
  overdueSurcharge?: number;
  overdueSurchargeApplied?: boolean;
}

export const ADMIN_BILL_CATEGORIES = [
  'Utilities',
  'Internet Fees',
  'Penalties',
  'Additional Charges'
] as const satisfies readonly BillCategory[];

export function isOverdueSurchargeEligibleCategory(category: BillCategory): boolean {
  return category !== 'Utilities' && category !== 'Penalties';
}

export function normalizeOverdueSurchargeAmount(value: unknown): number {
  const amount = typeof value === 'number' ? value : Number(value ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }
  return Math.round(amount * 100) / 100;
}

function todayDateString(): string {
  const today = new Date();
  const local = new Date(today.getTime() - today.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function isDateAfterDueDate(dueDate: string, referenceDate = todayDateString()): boolean {
  return Boolean(dueDate) && /^\d{4}-\d{2}-\d{2}$/.test(dueDate) && referenceDate > dueDate;
}

export function billOutstandingBeforeSurcharge(bill: OverdueSurchargeBillLike): number {
  const baseAmount = Math.max(0, Number(bill.amount ?? 0));
  const amountPaid = Math.max(0, Number(bill.amountPaid ?? 0));
  const rawBalanceDue = bill.balanceDue;
  const configuredSurcharge = normalizeOverdueSurchargeAmount(bill.overdueSurcharge);
  let outstanding = Number.isFinite(Number(rawBalanceDue))
    ? Math.max(0, Number(rawBalanceDue))
    : Math.max(0, baseAmount - amountPaid);
  if (bill.overdueSurchargeApplied === true && configuredSurcharge > 0) {
    outstanding = Math.max(0, Math.round((outstanding - configuredSurcharge) * 100) / 100);
  }
  return outstanding;
}

export function isBillPaidForSurcharge(bill: OverdueSurchargeBillLike): boolean {
  if (bill.status === 'Paid') {
    return true;
  }
  return billOutstandingBeforeSurcharge(bill) <= 0;
}

export function shouldApplyOverdueSurcharge(
  bill: OverdueSurchargeBillLike,
  referenceDate = todayDateString()
): boolean {
  const category = getBillCategory(bill.category, bill.description);
  return isOverdueSurchargeEligibleCategory(category) &&
    !bill.overdueSurchargeApplied &&
    !isBillPaidForSurcharge(bill) &&
    normalizeOverdueSurchargeAmount(bill.overdueSurcharge) > 0 &&
    isDateAfterDueDate(bill.dueDate ?? '', referenceDate);
}

export function effectiveBillBalanceDue(
  bill: OverdueSurchargeBillLike,
  referenceDate = todayDateString()
): number {
  const outstandingBefore = billOutstandingBeforeSurcharge(bill);
  if (outstandingBefore <= 0) {
    return 0;
  }
  const surcharge = normalizeOverdueSurchargeAmount(bill.overdueSurcharge);
  const shouldInclude = bill.overdueSurchargeApplied === true || shouldApplyOverdueSurcharge(bill, referenceDate);
  return shouldInclude
    ? Math.round((outstandingBefore + surcharge) * 100) / 100
    : Math.round(outstandingBefore * 100) / 100;
}

export function effectiveBillTotalDue(
  bill: OverdueSurchargeBillLike,
  referenceDate = todayDateString()
): number {
  const baseAmount = Math.max(0, Number(bill.amount ?? 0));
  const surcharge = normalizeOverdueSurchargeAmount(bill.overdueSurcharge);
  const shouldInclude = bill.overdueSurchargeApplied === true || shouldApplyOverdueSurcharge(bill, referenceDate);
  return shouldInclude
    ? Math.round((baseAmount + surcharge) * 100) / 100
    : Math.round(baseAmount * 100) / 100;
}

export function displayedOverdueSurcharge(
  bill: OverdueSurchargeBillLike,
  referenceDate = todayDateString()
): number {
  const surcharge = normalizeOverdueSurchargeAmount(bill.overdueSurcharge);
  if (surcharge <= 0) {
    return 0;
  }
  return bill.overdueSurchargeApplied === true || shouldApplyOverdueSurcharge(bill, referenceDate)
    ? surcharge
    : 0;
}

export function getBillCategory(category: unknown, description = ''): BillCategory {
  const savedCategory = BILL_CATEGORIES.find((item) => item === category);
  if (savedCategory) {
    return savedCategory;
  }

  const normalizedDescription = description.toLowerCase();
  if (/\brent\b/.test(normalizedDescription)) {
    return 'Rent';
  }
  if (/\butilities?\b|\bwater\b|\belectricity\b/.test(normalizedDescription)) {
    return 'Utilities';
  }
  if (/\binternet\b|\bwi[\s-]?fi\b/.test(normalizedDescription)) {
    return 'Internet Fees';
  }
  if (/\bpenalt(?:y|ies)\b|\blate fee\b|\blate charge\b/.test(normalizedDescription)) {
    return 'Penalties';
  }
  return 'Additional Charges';
}

export function getBillDescriptionPopup(
  category: BillCategory,
  description = ''
): BillDescriptionPopup | null {
  if (category !== 'Penalties' && category !== 'Additional Charges') {
    return null;
  }

  const normalizedDescription = description.trim();
  const prefix = `${category} · `;
  const customDescription = normalizedDescription.startsWith(prefix)
    ? normalizedDescription.slice(prefix.length).trim()
    : normalizedDescription === category
      ? ''
      : normalizedDescription;

  return customDescription ? { category, description: customDescription } : null;
}

export function getBillPostedTimestamp(value: unknown): number {
  if (value instanceof Date) {
    return value.getTime();
  }
  if (typeof value === 'string') {
    const timestamp = Date.parse(value);
    return Number.isNaN(timestamp) ? 0 : timestamp;
  }
  if (typeof value === 'object' && value !== null &&
      'toMillis' in value && typeof value.toMillis === 'function') {
    const timestamp = value.toMillis();
    return Number.isFinite(timestamp) ? timestamp : 0;
  }
  return 0;
}
