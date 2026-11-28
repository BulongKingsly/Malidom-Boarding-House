const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  balanceAfterExternalBillPayment,
  calculateBillPaymentAllocation
} = require('../lib/payment-allocation.js');

const outstandingBill = {
  id: 'bill-607',
  amount: 607,
  amountPaid: 0,
  balanceDue: 607,
  dueDate: '2026-12-01',
  category: 'Utilities'
};

test('a verified full payment settles the bill and clears the matching tenant balance', () => {
  const allocation = calculateBillPaymentAllocation(607, [outstandingBill]);

  assert.deepEqual(allocation.billAllocations, [{
    billId: 'bill-607',
    amountPaid: 607,
    balanceDue: 0,
    status: 'Paid',
    category: 'Utilities'
  }]);
  assert.equal(allocation.appliedAmount, 607);
  assert.equal(allocation.overpayment, 0);
  assert.equal(balanceAfterExternalBillPayment(-607, 607, allocation.overpayment), 0);
});

test('a verified partial payment preserves the remaining bill and tenant balance', () => {
  const allocation = calculateBillPaymentAllocation(300, [outstandingBill]);

  assert.deepEqual(allocation.billAllocations, [{
    billId: 'bill-607',
    amountPaid: 300,
    balanceDue: 307,
    status: 'Partially Paid',
    category: 'Utilities'
  }]);
  assert.equal(allocation.appliedAmount, 300);
  assert.equal(balanceAfterExternalBillPayment(-607, 300, allocation.overpayment), -307);
});

test('selected bills are allocated by due date and report each applied category', () => {
  const allocation = calculateBillPaymentAllocation(150, [
    {
      ...outstandingBill,
      id: 'later',
      amount: 100,
      balanceDue: 100,
      dueDate: '2026-12-02',
      category: 'Rent'
    },
    { ...outstandingBill, id: 'sooner', amount: 100, balanceDue: 100, dueDate: '2026-12-01' }
  ]);

  assert.deepEqual(allocation.billAllocations.map((bill) => [
    bill.billId,
    bill.amountPaid,
    bill.balanceDue,
    bill.status
  ]), [
    ['sooner', 100, 0, 'Paid'],
    ['later', 50, 50, 'Partially Paid']
  ]);
  assert.deepEqual(allocation.categories, ['Utilities', 'Rent']);
});
