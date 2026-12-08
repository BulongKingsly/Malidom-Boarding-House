const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  selectCompetingApplicationsToReject,
  buildManualRejectionSms,
  buildApprovalSms,
  buildStandbySms
} = require('../lib/application-approval.js');

const extractRoomNumber = (value) => {
  if (typeof value !== 'string') return '';
  const match = value.match(/\d+/);
  return match ? match[0] : '';
};

test('Single and Suite rooms auto-reject all competing pending applications for the same room', () => {
  const rejected = selectCompetingApplicationsToReject(
    [
      { id: 'app-1', preferredRoom: 'Room 101', status: 'Pending', numberOfOccupants: 1 },
      { id: 'app-2', preferredRoom: 'Room 101', status: 'Pending', numberOfOccupants: 1 },
      { id: 'app-3', preferredRoom: '101', status: 'Under Review', numberOfOccupants: 1 },
      { id: 'app-4', preferredRoom: 'Room 102', status: 'Pending', numberOfOccupants: 1 },
      { id: 'app-5', preferredRoom: 'Room 101', status: 'Approved', numberOfOccupants: 1 }
    ],
    {
      approvedApplicationId: 'app-1',
      roomNumber: '101',
      roomType: 'Single',
      remainingSlots: 0,
      extractRoomNumber
    }
  );

  assert.deepEqual(rejected.map((entry) => entry.candidate.id), ['app-2', 'app-3']);
  assert.equal(rejected[0].rejectionReason, 'Room 101 was assigned to another applicant.');
  assert.equal(
    rejected[0].smsMessage,
    'Your application for Room 101 was not approved because it was assigned to another applicant. You may apply for another available room.'
  );
  assert.ok(rejected[0].smsMessage.length <= 160);
});

test('Shared room with remaining slots keeps applicants that fit and rejects oversized applications', () => {
  const rejected = selectCompetingApplicationsToReject(
    [
      { id: 'app-approved', preferredRoom: 'Room 201', status: 'Pending', numberOfOccupants: 2 },
      { id: 'app-fits-1', preferredRoom: 'Room 201', status: 'Pending', numberOfOccupants: 1 },
      { id: 'app-fits-2', preferredRoom: 'Room 201', status: 'Under Review', numberOfOccupants: 2 },
      { id: 'app-too-large', preferredRoom: 'Room 201', status: 'Pending', numberOfOccupants: 3 },
      { id: 'app-other-room', preferredRoom: 'Room 202', status: 'Pending', numberOfOccupants: 4 }
    ],
    {
      approvedApplicationId: 'app-approved',
      roomNumber: '201',
      roomType: 'Shared',
      remainingSlots: 2,
      extractRoomNumber
    }
  );

  assert.deepEqual(rejected.map((entry) => entry.candidate.id), ['app-too-large']);
  assert.match(rejected[0].rejectionReason, /no longer has enough available slots for 3 occupant/);
  assert.equal(
    rejected[0].smsMessage,
    'Your application for Room 201 was not approved because the room no longer has enough slots. You may apply for another available room.'
  );
  assert.ok(rejected[0].smsMessage.length <= 160);
});

test('Shared room reaching full capacity auto-rejects all remaining pending applications for that room', () => {
  const rejected = selectCompetingApplicationsToReject(
    [
      { id: 'app-4th', preferredRoom: 'Room 201', status: 'Pending', numberOfOccupants: 1 },
      { id: 'app-5th', preferredRoom: 'Room 201', status: 'Pending', numberOfOccupants: 1 },
      { id: 'app-6th', preferredRoom: 'Room 201', status: 'Under Review', numberOfOccupants: 2 },
      { id: 'app-already-rejected', preferredRoom: 'Room 201', status: 'Rejected', numberOfOccupants: 1 },
      { id: 'app-room-202', preferredRoom: 'Room 202', status: 'Pending', numberOfOccupants: 1 }
    ],
    {
      approvedApplicationId: 'app-4th',
      roomNumber: '201',
      roomType: 'Shared',
      remainingSlots: 0,
      extractRoomNumber
    }
  );

  assert.deepEqual(rejected.map((entry) => entry.candidate.id), ['app-5th', 'app-6th']);
  assert.equal(rejected[0].rejectionReason, 'Room 201 has reached full occupancy capacity.');
  assert.equal(
    rejected[0].smsMessage,
    'Your application for Room 201 was not approved because the room is now full. You may apply for another available room.'
  );
  assert.ok(rejected[0].smsMessage.length <= 160);
});

test('manual rejection SMS includes the admin rejection reason and admin phone when provided', () => {
  const withPhone = buildManualRejectionSms('Incomplete requirements', '09605031826');
  assert.equal(
    withPhone,
    'Your tenant application was not approved. Reason: Incomplete requirements. Contact admin at 09605031826 for details.'
  );

  const withoutPhone = buildManualRejectionSms('Room is under maintenance.');
  assert.equal(
    withoutPhone,
    'Your tenant application was not approved. Reason: Room is under maintenance. Contact the boarding house admin for details.'
  );
});

test('approval SMS includes 3-day compliance deadline and optional admin remark when provided', () => {
  const withNote = buildApprovalSms('201', 'Bring 1 valid ID on move-in day');
  assert.equal(
    withNote,
    'Your application for Room 201 was approved. Check your email to set up your password. Please comply within 3 days or your account will be deleted. Note: Bring 1 valid ID on move-in day.'
  );

  const withoutNote = buildApprovalSms('201', '   ');
  assert.equal(
    withoutNote,
    'Your application for Room 201 was approved. Check your email for your password setup link. Please comply with onboarding within 3 days or your approval will be canceled and your account deleted.'
  );
});

test('standby SMS informs waitlisted applicants about the 3-day compliance window', () => {
  const message = buildStandbySms('101');
  assert.match(message, /Room 101/);
  assert.match(message, /3-day compliance window/);
  assert.match(message, /under review/i);
});
