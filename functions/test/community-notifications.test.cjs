const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  canReadCommunityNotification,
  communityImageObjectPath,
  createCommentReactionAdminAlert,
  createCommentReactionTenantAlert,
  createCommentReplyTenantAlert,
  createTenantAnnouncementActivityAlert,
  createTenantAnnouncementReactionAdminAlert,
  createTenantReplyAdminAlert,
  isCommunityNotificationReaction,
  normalizeNotificationTarget,
  updateCommunityReactionCounts
} = require('../lib/community-notifications.js');

test('replies notify the tenant who owns the parent comment', () => {
  assert.deepEqual(createCommentReplyTenantAlert({
    tenantEmail: 'TENANT@example.com',
    replierName: 'Management',
    announcementTitle: 'Water maintenance',
    replyBody: 'Thanks for letting us know.',
    createdAt: '2026-11-21T12:10:00.000Z'
  }), {
    recipient: 'tenant:tenant@example.com',
    title: 'Management replied to your comment',
    message: '"Water maintenance": Thanks for letting us know.',
    type: 'announcements',
    read: false,
    createdAt: '2026-11-21T12:10:00.000Z',
    link: '/tenant/announcements'
  });
});

test('new announcements notify only their selected tenant recipients', () => {
  assert.deepEqual(createTenantAnnouncementActivityAlert({
    tenantEmail: 'TEST.TENANT@example.com ',
    title: 'New announcement: Water maintenance',
    message: 'Management posted a new announcement.',
    createdAt: '2026-11-21T12:05:00.000Z'
  }), {
    recipient: 'tenant:test.tenant@example.com',
    title: 'New announcement: Water maintenance',
    message: 'Management posted a new announcement.',
    type: 'announcements',
    read: false,
    createdAt: '2026-11-21T12:05:00.000Z',
    link: '/tenant/announcements'
  });
});

test('tenant announcement replies create an unread admin bell and activity alert', () => {
  assert.deepEqual(createTenantReplyAdminAlert({
    authorName: 'Test Tenant',
    announcementTitle: 'Water maintenance',
    createdAt: '2026-11-21T12:00:00.000Z'
  }), {
    recipient: 'admin',
    title: 'Tenant replied to an announcement',
    message: 'Test Tenant replied to "Water maintenance".',
    type: 'announcements',
    read: false,
    createdAt: '2026-11-21T12:00:00.000Z',
    link: '/admin/announcements'
  });
});

test('general notifications have no room target', () => {
  assert.deepEqual(normalizeNotificationTarget('general', ['101']), {
    audience: 'general',
    roomNumbers: []
  });
});

test('room targets are normalized, deduplicated, and limited to 30 rooms', () => {
  assert.deepEqual(normalizeNotificationTarget('rooms', [' 201 ', 202, '201']), {
    audience: 'rooms',
    roomNumbers: ['201', '202']
  });
  assert.throws(() => normalizeNotificationTarget('rooms', []), RangeError);
  assert.throws(() => normalizeNotificationTarget('rooms', ['room-1']), RangeError);
  assert.throws(() => normalizeNotificationTarget(
    'rooms',
    Array.from({ length: 31 }, (_, index) => String(index + 1))
  ), RangeError);
});

test('room notification access is restricted to its stored tenant recipients', () => {
  const post = {
    audience: 'rooms',
    recipientEmails: ['tenant@example.com']
  };

  assert.equal(canReadCommunityNotification(post, 'TENANT@example.com'), true);
  assert.equal(canReadCommunityNotification(post, 'other@example.com'), false);
  assert.equal(canReadCommunityNotification({
    audience: 'general',
    recipientEmails: []
  }, 'other@example.com'), true);
});

test('announcement reactions accept only the supported reaction set', () => {
  for (const reaction of ['like', 'heart', 'care', 'haha', 'wow', 'sad', 'angry']) {
    assert.equal(isCommunityNotificationReaction(reaction), true);
  }
  assert.equal(isCommunityNotificationReaction('fear'), false);
  assert.equal(isCommunityNotificationReaction(undefined), false);
});

test('reaction counts toggle off and switch between reactions', () => {
  assert.deepEqual(updateCommunityReactionCounts(undefined, null, 'like'), {
    like: 1
  });
  assert.deepEqual(updateCommunityReactionCounts({ like: 1 }, 'like', null), {
    like: 0
  });
  assert.deepEqual(updateCommunityReactionCounts(
    { like: 2, heart: 1 },
    'like',
    'heart'
  ), {
    like: 1,
    heart: 2
  });
  assert.deepEqual(updateCommunityReactionCounts(
    updateCommunityReactionCounts(undefined, null, 'like'),
    null,
    'angry'
  ), {
    like: 1,
    angry: 1
  });
});

test('tenant announcement reactions notify the admin', () => {
  assert.deepEqual(createTenantAnnouncementReactionAdminAlert({
    authorName: 'Test Tenant',
    announcementTitle: 'Water maintenance',
    reaction: 'angry',
    createdAt: '2026-11-21T12:10:00.000Z'
  }), {
    recipient: 'admin',
    title: 'Tenant reacted to an announcement',
    message: 'Test Tenant reacted angry to "Water maintenance".',
    type: 'announcements',
    read: false,
    createdAt: '2026-11-21T12:10:00.000Z',
    link: '/admin/announcements'
  });
});

test('tenant reactions to a comment notify the admin and comment author only', () => {
  assert.deepEqual(createCommentReactionAdminAlert({
    authorName: 'Another tenant',
    commentAuthorName: 'Test Tenant',
    announcementTitle: 'Water maintenance',
    reaction: 'heart',
    createdAt: '2026-11-21T12:11:00.000Z'
  }), {
    recipient: 'admin',
    title: 'Tenant reacted to a comment',
    message: 'Another tenant reacted heart to Test Tenant\'s comment on "Water maintenance".',
    type: 'announcements',
    read: false,
    createdAt: '2026-11-21T12:11:00.000Z',
    link: '/admin/announcements'
  });
  assert.deepEqual(createCommentReactionTenantAlert({
    tenantEmail: 'TEST.TENANT@example.com',
    authorName: 'Another tenant',
    announcementTitle: 'Water maintenance',
    reaction: 'heart',
    createdAt: '2026-11-21T12:11:00.000Z'
  }), {
    recipient: 'tenant:test.tenant@example.com',
    title: 'Another tenant reacted to your comment',
    message: 'Another tenant reacted heart to your comment on "Water maintenance".',
    type: 'announcements',
    read: false,
    createdAt: '2026-11-21T12:11:00.000Z',
    link: '/tenant/announcements'
  });
});

test('announcement image URLs must point to the caller-owned media path in this bucket', () => {
  const validUrl = 'https://firebasestorage.googleapis.com/v0/b/test-bucket/o/' +
    'community-notifications%2Fpost-1%2Fcomments%2Fcomment-1%2Ftenant-1%2Fimage.jpg' +
    '?alt=media&token=token-1';
  assert.equal(communityImageObjectPath(
    validUrl,
    'test-bucket',
    'community-notifications/post-1/comments/comment-1/tenant-1/'
  ), 'community-notifications/post-1/comments/comment-1/tenant-1/image.jpg');
  assert.equal(communityImageObjectPath(
    validUrl,
    'test-bucket',
    'community-notifications/post-1/comments/comment-1/other-tenant/'
  ), null);
  assert.equal(communityImageObjectPath(
    'https://example.com/image.jpg',
    'test-bucket',
    'community-notifications/post-1/'
  ), null);
});
