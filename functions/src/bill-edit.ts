import {
  isDateAfterDueDate,
  isOverdueSurchargeEligibleCategory,
  normalizeOverdueSurchargeAmount
} from './billing-extension.js';

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface EditableBillSnapshot {
  category: string;
  amount: number;
  amountPaid: number;
  balanceDue: number;
  dueDate: string;
  status: string;
  overdueSurcharge?: number;
  overdueSurchargeApplied?: boolean;
  utilityDetails?: Record<string, unknown>;
}

export interface BillEditComputationInput {
  existing: EditableBillSnapshot;
  currentTenantBalance: number;
  amount: number;
  dueDate: string;
  description: string;
  overdueSurcharge: number;
  hasPendingPaymentSubmission: boolean;
  todayDate?: string;
}

export interface BillEditComputationResult {
  amount: number;
  balanceDue: number;
  dueDate: string;
  description: string;
  status: 'Unpaid' | 'Overdue';
  overdueSurcharge: number;
  overdueSurchargeApplied: boolean;
  newTenantBalance: number;
  updatedUtilityDetails?: Record<string, unknown>;
}

export function computeBillEdit(input: BillEditComputationInput): BillEditComputationResult {
  const { existing, hasPendingPaymentSubmission } = input;
  const amountPaid = Math.max(0, Number(existing.amountPaid ?? 0));
  const oldBalanceDue = Math.max(0, Number(existing.balanceDue ?? existing.amount ?? 0));

  if (existing.status === 'Paid' || amountPaid > 0 || oldBalanceDue <= 0) {
    throw new Error('Only unpaid bills with no recorded payments can be edited.');
  }
  if (hasPendingPaymentSubmission) {
    throw new Error('This bill cannot be edited while a payment submission is awaiting verification.');
  }

  const newAmount = roundCurrency(Number(input.amount));
  if (!Number.isFinite(newAmount) || newAmount <= 0) {
    throw new Error('Bill amount must be greater than zero.');
  }
  const normalizedSurcharge = normalizeOverdueSurchargeAmount(input.overdueSurcharge);
  const eligibleSurcharge = isOverdueSurchargeEligibleCategory(existing.category)
    ? normalizedSurcharge
    : 0;
  const referenceDate = input.todayDate ?? new Date().toISOString().slice(0, 10);
  const isOverdue = isDateAfterDueDate(input.dueDate, referenceDate);
  const overdueSurchargeApplied = isOverdue && eligibleSurcharge > 0;
  const newBalanceDue = overdueSurchargeApplied
    ? roundCurrency(newAmount + eligibleSurcharge)
    : newAmount;
  const newStatus: 'Unpaid' | 'Overdue' = isOverdue ? 'Overdue' : 'Unpaid';

  const currentBalance = Number(input.currentTenantBalance ?? 0);
  if (!Number.isFinite(currentBalance)) {
    throw new Error('The tenant account balance is invalid.');
  }
  const balanceDelta = roundCurrency(oldBalanceDue - newBalanceDue);
  const newTenantBalance = currentBalance > 0
    ? currentBalance
    : Math.min(0, roundCurrency(currentBalance + balanceDelta));

  let updatedUtilityDetails: Record<string, unknown> | undefined;
  if (existing.category === 'Utilities' && existing.utilityDetails && typeof existing.utilityDetails === 'object') {
    const details = { ...existing.utilityDetails };
    details['lateSurchargeAmount'] = eligibleSurcharge;
    const prevRoomTotal = Number(details['roomTotalAmount'] ?? 0);
    const prevBillAmount = Math.max(0, Number(existing.amount ?? 0));
    const isSingleBillForRoom = Math.abs(prevRoomTotal - prevBillAmount) <= 0.01;
    if (isSingleBillForRoom) {
      details['roomTotalAmount'] = newAmount;
      if (details['utilityType'] === 'water') {
        details['waterAmount'] = newAmount;
      }
    }
    updatedUtilityDetails = details;
  }

  return {
    amount: newAmount,
    balanceDue: newBalanceDue,
    dueDate: input.dueDate,
    description: input.description.trim(),
    status: newStatus,
    overdueSurcharge: eligibleSurcharge,
    overdueSurchargeApplied,
    newTenantBalance,
    ...(updatedUtilityDetails ? { updatedUtilityDetails } : {})
  };
}
