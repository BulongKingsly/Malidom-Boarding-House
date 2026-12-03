const { test } = require('node:test');
const assert = require('node:assert/strict');
const { computeBillEdit } = require('../lib/bill-edit.js');

test('edits an unpaid bill and adjusts tenant balance by exact delta', () => {
  const result = computeBillEdit({
    existing: {
      category: 'Utilities',
      amount: 1000,
      amountPaid: 0,
      balanceDue: 1000,
      dueDate: '2026-12-20',
      status: 'Unpaid',
      utilityDetails: {
        utilityType: 'water',
        waterAmount: 1000,
        roomTotalAmount: 1000,
        lateSurchargeAmount: 0
      }
    },
    currentTenantBalance: -1500,
    amount: 850,
    dueDate: '2026-12-25',
    description: 'Water bill · corrected reading',
    overdueSurcharge: 50,
    hasPendingPaymentSubmission: false,
    todayDate: '2026-12-03'
  });

  assert.equal(result.amount, 850);
  assert.equal(result.balanceDue, 850);
  assert.equal(result.status, 'Unpaid');
  assert.equal(result.overdueSurcharge, 50);
  assert.equal(result.overdueSurchargeApplied, false);
  assert.equal(result.newTenantBalance, -1350);
  assert.equal(result.updatedUtilityDetails.waterAmount, 850);
  assert.equal(result.updatedUtilityDetails.roomTotalAmount, 850);
  assert.equal(result.updatedUtilityDetails.lateSurchargeAmount, 50);
});

test('applies overdue surcharge immediately if edited due date is already past due', () => {
  const result = computeBillEdit({
    existing: {
      category: 'Internet Fees',
      amount: 500,
      amountPaid: 0,
      balanceDue: 500,
      dueDate: '2026-12-20',
      status: 'Unpaid'
    },
    currentTenantBalance: -500,
    amount: 600,
    dueDate: '2026-11-15',
    description: 'Internet Fees · Nov',
    overdueSurcharge: 40,
    hasPendingPaymentSubmission: false,
    todayDate: '2026-12-03'
  });

  assert.equal(result.status, 'Overdue');
  assert.equal(result.overdueSurchargeApplied, true);
  assert.equal(result.balanceDue, 640);
  assert.equal(result.newTenantBalance, -640);
});

test('blocks editing paid, partially paid, or pending-verification bills', () => {
  assert.throws(() => computeBillEdit({
    existing: {
      category: 'Utilities',
      amount: 500,
      amountPaid: 100,
      balanceDue: 400,
      dueDate: '2026-12-20',
      status: 'Partially Paid'
    },
    currentTenantBalance: -400,
    amount: 450,
    dueDate: '2026-12-20',
    description: 'Water',
    overdueSurcharge: 0,
    hasPendingPaymentSubmission: false
  }), /Only unpaid bills/);

  assert.throws(() => computeBillEdit({
    existing: {
      category: 'Utilities',
      amount: 500,
      amountPaid: 0,
      balanceDue: 500,
      dueDate: '2026-12-20',
      status: 'Unpaid'
    },
    currentTenantBalance: -500,
    amount: 450,
    dueDate: '2026-12-20',
    description: 'Water',
    overdueSurcharge: 0,
    hasPendingPaymentSubmission: true
  }), /awaiting verification/);
});

test('strips overdue surcharge when editing a Penalties bill', () => {
  const result = computeBillEdit({
    existing: {
      category: 'Penalties',
      amount: 200,
      amountPaid: 0,
      balanceDue: 200,
      dueDate: '2026-12-20',
      status: 'Unpaid'
    },
    currentTenantBalance: -200,
    amount: 150,
    dueDate: '2026-12-20',
    description: 'Penalties · Reduced fee',
    overdueSurcharge: 50,
    hasPendingPaymentSubmission: false,
    todayDate: '2026-12-03'
  });

  assert.equal(result.overdueSurcharge, 0);
  assert.equal(result.balanceDue, 150);
  assert.equal(result.newTenantBalance, -150);
});
