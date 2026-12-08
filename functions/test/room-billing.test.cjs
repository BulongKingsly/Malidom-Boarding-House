const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateFixedSharedRoomCharge,
  computeSharedRoomBillShares,
  daysBetweenIsoDates,
  isWithinUpcomingAvailabilityWindow,
  splitAmountByOccupants
} = require('../lib/room-billing.js');

test('calculateFixedSharedRoomCharge multiplies fixed per-person rate by occupant count regardless of room vacancy', () => {
  assert.equal(calculateFixedSharedRoomCharge(2100, 1), 2100);
  assert.equal(calculateFixedSharedRoomCharge(2100, 2), 4200);
  assert.equal(calculateFixedSharedRoomCharge(0, 1), 0);
});

test('computeSharedRoomBillShares splits metered electricity proportionally by current occupants', () => {
  const shares = computeSharedRoomBillShares(1000, [1, 2], 'split_by_occupants');
  assert.deepEqual(shares, [333.33, 666.67]);
  assert.equal(shares.reduce((sum, value) => sum + value, 0), 1000);
});

test('computeSharedRoomBillShares bills fixed per-person charges without dividing by current occupants', () => {
  assert.deepEqual(
    computeSharedRoomBillShares(250, [1], 'per_person'),
    [250]
  );
  assert.deepEqual(
    computeSharedRoomBillShares(250, [1, 2], 'per_person'),
    [250, 500]
  );
});

test('splitAmountByOccupants still rejects invalid amounts or occupancy counts', () => {
  assert.throws(() => splitAmountByOccupants(0, [1]), RangeError);
  assert.throws(() => splitAmountByOccupants(500, []), RangeError);
});

test('isWithinUpcomingAvailabilityWindow matches dates within 0..45 days only', () => {
  assert.equal(daysBetweenIsoDates('2026-12-08', '2027-01-22'), 45);
  assert.equal(isWithinUpcomingAvailabilityWindow('2026-12-08', '2026-12-08'), true);
  assert.equal(isWithinUpcomingAvailabilityWindow('2027-01-22', '2026-12-08'), true);
  assert.equal(isWithinUpcomingAvailabilityWindow('2027-01-23', '2026-12-08'), false);
  assert.equal(isWithinUpcomingAvailabilityWindow('2026-12-07', '2026-12-08'), false);
  assert.equal(isWithinUpcomingAvailabilityWindow('', '2026-12-08'), false);
});
