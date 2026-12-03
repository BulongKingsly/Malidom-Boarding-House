const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  latestApprovedExtension,
  resolveExtensionBill
} = require('../lib/billing-extension.js');
const { splitAmountByOccupants } = require('../lib/room-billing.js');

const extensionIdentity = {
  tenantId: 'tenant-1',
  tenantEmail: 'test.tenant@example.com',
  billCategory: 'Penalties'
};

const penaltyBill = {
  id: 'penalty-bill',
  tenantId: 'tenant-1',
  tenantEmail: 'test.tenant@example.com',
  category: 'Penalties',
  amount: 65,
  amountPaid: 0,
  balanceDue: 65,
  dueDate: '2026-11-23',
  status: 'Unpaid'
};

test('resolves the linked Penalties bill without changing its financial fields', () => {
  const result = resolveExtensionBill([penaltyBill], extensionIdentity, penaltyBill.id);

  assert.equal(result.matchedBy, 'billId');
  assert.equal(result.bill.id, penaltyBill.id);
  assert.equal(result.bill.amount, 65);
  assert.equal(result.bill.balanceDue, 65);
  assert.equal(result.bill.status, 'Unpaid');
  assert.equal(result.bill.dueDate, '2026-11-23');
});

test('repairs a missing or stale bill ID only when there is one outstanding category match', () => {
  for (const billId of ['', 'deleted-bill']) {
    const result = resolveExtensionBill([penaltyBill], extensionIdentity, billId);

    assert.equal(result.matchedBy, 'tenant-category');
    assert.equal(result.bill.id, penaltyBill.id);
  }
});

test('does not guess between multiple outstanding bills in the same category', () => {
  const secondBill = {
    ...penaltyBill,
    id: 'second-penalty-bill',
    dueDate: '2026-12-01',
    amount: 40,
    balanceDue: 40
  };
  const result = resolveExtensionBill(
    [penaltyBill, secondBill],
    extensionIdentity,
    'deleted-bill'
  );

  assert.equal(result.bill, null);
  assert.equal(result.candidateCount, 2);
});

test('uses the exact linked bill when a tenant has multiple Penalties bills', () => {
  const secondBill = {
    ...penaltyBill,
    id: 'second-penalty-bill',
    dueDate: '2026-12-01',
    amount: 40,
    balanceDue: 40
  };
  const result = resolveExtensionBill(
    [penaltyBill, secondBill],
    extensionIdentity,
    secondBill.id
  );

  assert.equal(result.matchedBy, 'billId');
  assert.equal(result.bill.id, secondBill.id);
});

test('rejects a linked bill owned by another tenant or in another category', () => {
  const mismatchedBills = [
    { ...penaltyBill, tenantId: 'tenant-2' },
    { ...penaltyBill, category: 'Utilities' }
  ];

  const result = resolveExtensionBill(mismatchedBills, extensionIdentity, penaltyBill.id);

  assert.equal(result.bill, null);
  assert.equal(result.candidateCount, 0);
});

test('reconciliation prefers the most recently decided approved request', () => {
  const olderRequest = {
    id: 'extension-1',
    status: 'Approved',
    requestedDueDate: '2026-12-03',
    decidedAt: '2026-11-18T10:00:00.000Z'
  };
  const newerRequest = {
    id: 'extension-2',
    status: 'Approved',
    requestedDueDate: '2026-12-10',
    decidedAt: '2026-11-19T10:00:00.000Z'
  };

  assert.equal(
    latestApprovedExtension([newerRequest, olderRequest]).requestedDueDate,
    '2026-12-10'
  );
});

test('splits shared-room bills by occupant count and assigns rounding remainder exactly', () => {
  const shares = splitAmountByOccupants(10, [1, 1, 1]);

  assert.deepEqual(shares, [3.33, 3.33, 3.34]);
  assert.equal(shares.reduce((total, share) => total + share, 0), 10);
  assert.deepEqual(splitAmountByOccupants(100, [1, 2]), [33.33, 66.67]);
});

test('applies configured overdue surcharge to overdue Utilities bills after due date', () => {
  const { getEffectiveBillAmounts } = require('../lib/billing-extension.js');
  const beforeDue = getEffectiveBillAmounts({
    category: 'Utilities',
    amount: 400,
    amountPaid: 0,
    balanceDue: 400,
    dueDate: '2026-12-10',
    overdueSurcharge: 50,
    status: 'Unpaid'
  }, '2026-12-10');
  assert.equal(beforeDue.surchargeApplicableNow, false);
  assert.equal(beforeDue.balanceDue, 400);

  const afterDue = getEffectiveBillAmounts({
    category: 'Utilities',
    amount: 400,
    amountPaid: 0,
    balanceDue: 400,
    dueDate: '2026-12-10',
    overdueSurcharge: 50,
    status: 'Unpaid'
  }, '2026-12-11');
  assert.equal(afterDue.surchargeApplicableNow, true);
  assert.equal(afterDue.effectiveTotal, 450);
  assert.equal(afterDue.balanceDue, 450);
});
