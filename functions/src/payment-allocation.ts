export interface PayableBillForAllocation {
  id: string;
  amount: number;
  amountPaid: number;
  balanceDue: number;
  dueDate: string;
  category: string;
  effectiveAmount?: number;
}

export interface BillPaymentAllocation {
  billId: string;
  amountPaid: number;
  balanceDue: number;
  status: 'Paid' | 'Partially Paid' | 'Unpaid';
  category: string;
}

export interface BillPaymentAllocationResult {
  billAllocations: BillPaymentAllocation[];
  appliedAmount: number;
  overpayment: number;
  categories: string[];
}

function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateBillPaymentAllocation(
  amount: number,
  bills: PayableBillForAllocation[]
): BillPaymentAllocationResult {
  let remainingPayment = amount;
  const billAllocations: BillPaymentAllocation[] = [];

  for (const bill of [...bills].sort((first, second) =>
    first.dueDate.localeCompare(second.dueDate)
  )) {
    const outstanding = Math.max(0, bill.balanceDue);
    if (outstanding <= 0 || remainingPayment <= 0) continue;

    const totalAmount = Number.isFinite(bill.effectiveAmount)
      ? Math.max(0, Number(bill.effectiveAmount))
      : Math.max(0, bill.amount);
    const applied = Math.min(remainingPayment, outstanding);
    const amountPaid = roundCurrency(bill.amountPaid + applied);
    const balanceDue = Math.max(0, roundCurrency(totalAmount - amountPaid));
    billAllocations.push({
      billId: bill.id,
      amountPaid,
      balanceDue,
      status: balanceDue === 0
        ? 'Paid'
        : amountPaid > 0
          ? 'Partially Paid'
          : 'Unpaid',
      category: bill.category
    });
    remainingPayment = roundCurrency(remainingPayment - applied);
  }

  return {
    billAllocations,
    appliedAmount: roundCurrency(amount - remainingPayment),
    overpayment: roundCurrency(remainingPayment),
    categories: [...new Set(billAllocations.map((bill) => bill.category))]
  };
}

export function balanceAfterExternalBillPayment(
  balance: number,
  amount: number,
  overpayment: number
): number {
  const updatedBalance = balance > 0 ? balance + overpayment : balance + amount;
  return roundCurrency(updatedBalance);
}
