const test = require('node:test');
const assert = require('node:assert/strict');
const {
  billDetailsChanged,
  isEligibleTenantSmsRecipient,
  isEmergencyAnnouncement,
  shouldSendBillingReminder,
  shouldNotifyHighPriorityMaintenance
} = require('../lib/notification-policy.js');

test('bill notifications are triggered by charge or due-date changes, not payment updates', () => {
  assert.equal(billDetailsChanged(
    { amount: 607, amountPaid: 0, balanceDue: 607, status: 'Unpaid' },
    { amount: 607, amountPaid: 300, balanceDue: 307, status: 'Partially Paid' }
  ), false);
  assert.equal(billDetailsChanged(
    { amount: 607, dueDate: '2026-12-01' },
    { amount: 700, dueDate: '2026-12-01' }
  ), true);
  assert.equal(billDetailsChanged(
    { amount: 607, dueDate: '2026-12-01' },
    { amount: 607, dueDate: '2026-12-05' }
  ), true);
});

test('tenant SMS requires active status and consent under the current notice', () => {
  const consent = { smsConsent: true, smsConsentVersion: 'tenant-alerts-v1' };
  assert.equal(isEligibleTenantSmsRecipient({ status: 'active', ...consent }), true);
  assert.equal(isEligibleTenantSmsRecipient({ status: 'inactive', ...consent }), false);
  assert.equal(isEligibleTenantSmsRecipient({
    status: 'active',
    smsConsent: true,
    smsConsentVersion: 'application-status-only'
  }), false);
  assert.equal(isEligibleTenantSmsRecipient({ status: 'active', smsConsent: false }), false);
});

test('billing reminders are suppressed while a payment is pending verification', () => {
  const tenant = {
    status: 'active',
    smsConsent: true,
    smsConsentVersion: 'tenant-alerts-v1'
  };
  assert.equal(shouldSendBillingReminder(tenant, false), true);
  assert.equal(shouldSendBillingReminder(tenant, true), false);
  assert.equal(shouldSendBillingReminder({
    ...tenant,
    smsConsentVersion: 'application-status-only'
  }, false), false);
});

test('high-priority maintenance alerts only on creation or transition to High', () => {
  assert.equal(shouldNotifyHighPriorityMaintenance('High'), true);
  assert.equal(shouldNotifyHighPriorityMaintenance('High', 'Medium'), true);
  assert.equal(shouldNotifyHighPriorityMaintenance('High', 'High'), false);
  assert.equal(shouldNotifyHighPriorityMaintenance('Low', 'Medium'), false);
});

test('only an explicit emergency selection enables announcement SMS', () => {
  assert.equal(isEmergencyAnnouncement(true), true);
  assert.equal(isEmergencyAnnouncement(false), false);
  assert.equal(isEmergencyAnnouncement(undefined), false);
});
