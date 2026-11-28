export type CommunityNotificationAudience = 'general' | 'rooms';
export const COMMUNITY_NOTIFICATION_REACTIONS = [
  'like',
  'heart',
  'care',
  'haha',
  'wow',
  'sad',
  'angry'
] as const;
export type CommunityNotificationReaction = typeof COMMUNITY_NOTIFICATION_REACTIONS[number];
export type CommunityNotificationReactionCounts =
  Partial<Record<CommunityNotificationReaction, number>>;

export interface CommunityNotificationPost {
  audience: CommunityNotificationAudience;
  recipientEmails: string[];
}

export interface AdminAnnouncementActivityAlert {
  recipient: 'admin';
  title: string;
  message: string;
  type: 'announcements';
  read: false;
  createdAt: string;
  link: '/admin/announcements';
}

export interface TenantAnnouncementActivityAlert {
  recipient: string;
  title: string;
  message: string;
  type: 'announcements';
  read: false;
  createdAt: string;
  link: '/tenant/announcements';
}

export function isCommunityNotificationReaction(
  value: unknown
): value is CommunityNotificationReaction {
  return typeof value === 'string' &&
    COMMUNITY_NOTIFICATION_REACTIONS.some((reaction) => reaction === value);
}

export function communityNotificationReactionLabel(
  reaction: CommunityNotificationReaction
): string {
  return reaction[0].toUpperCase() + reaction.slice(1);
}

export function communityImageObjectPath(
  value: unknown,
  bucketName: string,
  expectedPrefix: string
): string | null {
  if (typeof value !== 'string' || value.length > 3000) {
    return null;
  }
  try {
    const url = new URL(value);
    const match = url.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
    if (url.hostname !== 'firebasestorage.googleapis.com' || !match ||
        decodeURIComponent(match[1]) !== bucketName ||
        !url.searchParams.get('token')) {
      return null;
    }
    const objectPath = decodeURIComponent(match[2]);
    return objectPath.startsWith(expectedPrefix) ? objectPath : null;
  } catch {
    return null;
  }
}

export function updateCommunityReactionCounts(
  counts: CommunityNotificationReactionCounts | undefined,
  previous: CommunityNotificationReaction | null,
  next: CommunityNotificationReaction | null
): CommunityNotificationReactionCounts {
  const updated = { ...counts };
  if (previous) {
    updated[previous] = Math.max(0, (updated[previous] ?? 0) - 1);
  }
  if (next) {
    updated[next] = (updated[next] ?? 0) + 1;
  }
  return updated;
}

export function createTenantReplyAdminAlert(input: {
  authorName: string;
  announcementTitle: string;
  createdAt: string;
}): AdminAnnouncementActivityAlert {
  return {
    recipient: 'admin',
    title: 'Tenant replied to an announcement',
    message: `${input.authorName} replied to "${input.announcementTitle}".`,
    type: 'announcements',
    read: false,
    createdAt: input.createdAt,
    link: '/admin/announcements'
  };
}

export function createTenantAnnouncementActivityAlert(input: {
  tenantEmail: string;
  title: string;
  message: string;
  createdAt: string;
}): TenantAnnouncementActivityAlert {
  return {
    recipient: `tenant:${input.tenantEmail.trim().toLowerCase()}`,
    title: input.title,
    message: input.message,
    type: 'announcements',
    read: false,
    createdAt: input.createdAt,
    link: '/tenant/announcements'
  };
}

export function createCommentReplyTenantAlert(input: {
  tenantEmail: string;
  replierName: string;
  announcementTitle: string;
  replyBody: string;
  createdAt: string;
}): TenantAnnouncementActivityAlert {
  const replyExcerpt = input.replyBody.length > 180
    ? `${input.replyBody.slice(0, 177)}...`
    : input.replyBody;
  return {
    recipient: `tenant:${input.tenantEmail.trim().toLowerCase()}`,
    title: `${input.replierName} replied to your comment`,
    message: `"${input.announcementTitle}": ${replyExcerpt}`,
    type: 'announcements',
    read: false,
    createdAt: input.createdAt,
    link: '/tenant/announcements'
  };
}

export function createTenantAnnouncementReactionAdminAlert(input: {
  authorName: string;
  announcementTitle: string;
  reaction: CommunityNotificationReaction;
  createdAt: string;
}): AdminAnnouncementActivityAlert {
  const label = communityNotificationReactionLabel(input.reaction).toLowerCase();
  return {
    recipient: 'admin',
    title: 'Tenant reacted to an announcement',
    message: `${input.authorName} reacted ${label} to "${input.announcementTitle}".`,
    type: 'announcements',
    read: false,
    createdAt: input.createdAt,
    link: '/admin/announcements'
  };
}

export function createCommentReactionAdminAlert(input: {
  authorName: string;
  commentAuthorName: string;
  announcementTitle: string;
  reaction: CommunityNotificationReaction;
  createdAt: string;
}): AdminAnnouncementActivityAlert {
  const label = communityNotificationReactionLabel(input.reaction).toLowerCase();
  return {
    recipient: 'admin',
    title: 'Tenant reacted to a comment',
    message: `${input.authorName} reacted ${label} to ${input.commentAuthorName}'s comment on "${input.announcementTitle}".`,
    type: 'announcements',
    read: false,
    createdAt: input.createdAt,
    link: '/admin/announcements'
  };
}

export function createCommentReactionTenantAlert(input: {
  tenantEmail: string;
  authorName: string;
  announcementTitle: string;
  reaction: CommunityNotificationReaction;
  createdAt: string;
}): TenantAnnouncementActivityAlert {
  const label = communityNotificationReactionLabel(input.reaction).toLowerCase();
  return {
    recipient: `tenant:${input.tenantEmail.trim().toLowerCase()}`,
    title: `${input.authorName} reacted to your comment`,
    message: `${input.authorName} reacted ${label} to your comment on "${input.announcementTitle}".`,
    type: 'announcements',
    read: false,
    createdAt: input.createdAt,
    link: '/tenant/announcements'
  };
}

export function normalizeNotificationTarget(
  audience: unknown,
  roomNumbers: unknown
): { audience: CommunityNotificationAudience; roomNumbers: string[] } {
  if (audience === 'general') {
    return { audience, roomNumbers: [] };
  }
  if (audience !== 'rooms' || !Array.isArray(roomNumbers)) {
    throw new RangeError('Choose general notifications or one or more rooms.');
  }

  const normalizedRooms = [...new Set(roomNumbers.map((room) =>
    typeof room === 'string' || typeof room === 'number' ? String(room).trim() : ''
  ))];
  if (normalizedRooms.length === 0 || normalizedRooms.length > 30 ||
      normalizedRooms.some((room) => !/^\d{1,6}$/.test(room))) {
    throw new RangeError('Choose between 1 and 30 valid rooms.');
  }
  return { audience, roomNumbers: normalizedRooms };
}

export function canReadCommunityNotification(
  post: CommunityNotificationPost,
  email: string
): boolean {
  return post.audience === 'general' ||
    post.recipientEmails.some((recipient) =>
      recipient.trim().toLowerCase() === email.trim().toLowerCase()
    );
}
