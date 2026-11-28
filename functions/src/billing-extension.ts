export interface ExtensionBillCandidate {
  id: string;
  tenantId?: unknown;
  tenantEmail?: unknown;
  category?: unknown;
  description?: unknown;
  amount?: unknown;
  amountPaid?: unknown;
  balanceDue?: unknown;
}

export interface ExtensionBillIdentity {
  tenantId?: string;
  tenantEmail?: string;
  billCategory?: string;
}

export interface ApprovedExtension {
  id: string;
  status: string;
  requestedDueDate: string;
  decidedAt?: string;
  date?: string;
}

export type ExtensionBillResolution =
  | { bill: ExtensionBillCandidate; matchedBy: 'billId' | 'tenant-category' }
  | { bill: null; matchedBy: null; candidateCount: number };

function normalizedEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function normalizedCategory(value: unknown): string {
  if (typeof value !== 'string') return '';
  const category = value.trim().toLowerCase();
  if (category === 'penalty') return 'penalties';
  return category;
}

function matchesIdentity(
  bill: ExtensionBillCandidate,
  identity: ExtensionBillIdentity
): boolean {
  const tenantId = identity.tenantId?.trim() ?? '';
  const tenantEmail = normalizedEmail(identity.tenantEmail);
  const billTenantId = typeof bill.tenantId === 'string' ? bill.tenantId.trim() : '';
  const billTenantEmail = normalizedEmail(bill.tenantEmail);

  if (tenantId) {
    return billTenantId === tenantId &&
      (!tenantEmail || !billTenantEmail || billTenantEmail === tenantEmail);
  }
  return Boolean(tenantEmail && billTenantEmail === tenantEmail);
}

function hasOutstandingBalance(bill: ExtensionBillCandidate): boolean {
  const amountPaid = Number(bill.amountPaid ?? 0);
  const balanceDue = bill.balanceDue === undefined
    ? Number(bill.amount ?? 0) - amountPaid
    : Number(bill.balanceDue);
  return Number.isFinite(balanceDue) && balanceDue > 0;
}

export function resolveExtensionBill(
  bills: ExtensionBillCandidate[],
  identity: ExtensionBillIdentity,
  requestedBillId: string
): ExtensionBillResolution {
  const category = normalizedCategory(identity.billCategory);
  const isMatchingBill = (bill: ExtensionBillCandidate) =>
    matchesIdentity(bill, identity) &&
    Boolean(category) &&
    normalizedCategory(bill.category) === category;
  const linkedBill = bills.find((bill) => bill.id === requestedBillId);

  if (linkedBill && isMatchingBill(linkedBill)) {
    return { bill: linkedBill, matchedBy: 'billId' };
  }

  const candidates = bills.filter((bill) =>
    isMatchingBill(bill) && hasOutstandingBalance(bill)
  );
  return candidates.length === 1
    ? { bill: candidates[0], matchedBy: 'tenant-category' }
    : { bill: null, matchedBy: null, candidateCount: candidates.length };
}

export function latestApprovedExtension<T extends ApprovedExtension>(
  extensions: T[]
): T | undefined {
  return extensions
    .filter((extension) => extension.status === 'Approved')
    .sort((first, second) =>
      (second.decidedAt ?? second.date ?? '').localeCompare(
        first.decidedAt ?? first.date ?? ''
      ) || second.id.localeCompare(first.id)
    )[0];
}

export interface OverdueSurchargeBillData {
  category?: unknown;
  description?: unknown;
  status?: unknown;
  dueDate?: unknown;
  amount?: unknown;
  amountPaid?: unknown;
  balanceDue?: unknown;
  overdueSurcharge?: unknown;
  overdueSurchargeApplied?: unknown;
}

export interface EffectiveBillAmounts {
  category: string;
  configuredOverdueSurcharge: number;
  overdueSurchargeApplied: boolean;
  surchargeApplicableNow: boolean;
  originalAmount: number;
  amountPaid: number;
  effectiveTotal: number;
  balanceDue: number;
}

function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function normalizeOverdueSurchargeAmount(value: unknown): number {
  const amount = typeof value === 'number' ? value : Number(value ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }
  return roundCurrency(amount);
}

export function isOverdueSurchargeEligibleCategory(category: unknown): boolean {
  return category !== 'Utilities' && category !== 'Penalties';
}

export function isDateAfterDueDate(dueDate: unknown, referenceDate: string): boolean {
  return typeof dueDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(dueDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(referenceDate) &&
    referenceDate > dueDate;
}

export function getEffectiveBillAmounts(
  bill: OverdueSurchargeBillData,
  referenceDate: string
): EffectiveBillAmounts {
  const category = typeof bill.category === 'string' ? bill.category : '';
  const originalAmount = Math.max(0, Number(bill.amount ?? 0));
  const amountPaid = Math.max(0, Number(bill.amountPaid ?? 0));
  const storedBalance = bill.balanceDue === undefined
    ? Math.max(0, originalAmount - amountPaid)
    : Math.max(0, Number(bill.balanceDue ?? 0));
  const configuredOverdueSurcharge = normalizeOverdueSurchargeAmount(bill.overdueSurcharge);
  const overdueSurchargeApplied = bill.overdueSurchargeApplied === true;
  const paid = bill.status === 'Paid' || storedBalance <= 0 || amountPaid >= originalAmount && !overdueSurchargeApplied;
  const surchargeApplicableNow = !overdueSurchargeApplied &&
    isOverdueSurchargeEligibleCategory(category) &&
    !paid &&
    configuredOverdueSurcharge > 0 &&
    isDateAfterDueDate(bill.dueDate, referenceDate);

  let effectiveTotal = originalAmount;
  let balanceDue = storedBalance;
  if (overdueSurchargeApplied) {
    effectiveTotal = roundCurrency(originalAmount + configuredOverdueSurcharge);
    balanceDue = Math.max(0, roundCurrency(effectiveTotal - amountPaid));
  } else if (surchargeApplicableNow) {
    effectiveTotal = roundCurrency(originalAmount + configuredOverdueSurcharge);
    balanceDue = roundCurrency(storedBalance + configuredOverdueSurcharge);
  } else {
    balanceDue = Math.max(0, roundCurrency(storedBalance));
    effectiveTotal = Math.max(originalAmount, roundCurrency(amountPaid + balanceDue));
  }

  return {
    category,
    configuredOverdueSurcharge,
    overdueSurchargeApplied,
    surchargeApplicableNow,
    originalAmount,
    amountPaid,
    effectiveTotal,
    balanceDue
  };
}
