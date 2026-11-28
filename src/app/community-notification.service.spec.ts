import {
  buildCommunityNotificationCommentTree,
  CommunityNotificationComment,
  CommunityNotificationPost,
  isCommunityNotificationUnread,
  summarizeCommunityNotificationReactions
} from './community-notification.service';

const post: CommunityNotificationPost = {
  id: 'notice-1',
  title: 'Water maintenance',
  message: 'Water will be unavailable.',
  audience: 'general',
  roomNumbers: [],
  recipientEmails: [],
  authorId: 'admin-1',
  createdAt: '2026-11-18T10:00:00.000Z',
  lastActivityAt: '2026-11-18T10:00:00.000Z',
  commentCount: 0
};

describe('isCommunityNotificationUnread', () => {
  it('counts an unviewed post as unread', () => {
    expect(isCommunityNotificationUnread(post)).toBeTrue();
  });

  describe('summarizeCommunityNotificationReactions', () => {
    it('shows each reaction count independently', () => {
      expect(summarizeCommunityNotificationReactions({
        like: 1,
        angry: 1
      })).toEqual([
        { reaction: 'like', label: 'Like', emoji: '👍', count: 1 },
        { reaction: 'angry', label: 'Angry', emoji: '😡', count: 1 }
      ]);
    });

    it('does not show reaction types with no reactions', () => {
      expect(summarizeCommunityNotificationReactions({
        like: 0,
        heart: 2
      })).toEqual([
        { reaction: 'heart', label: 'Heart', emoji: '❤️', count: 2 }
      ]);
    });
  });

  describe('buildCommunityNotificationCommentTree', () => {
    const comment = (id: string, parentCommentId?: string): CommunityNotificationComment => ({
      id,
      parentCommentId,
      authorId: `author-${id}`,
      authorEmail: `${id}@example.com`,
      authorName: id,
      authorRole: 'tenant',
      body: id,
      createdAt: `2026-11-18T10:0${id.length}:00.000Z`
    });

    it('nests replies at their parent while keeping root comments separate', () => {
      const tree = buildCommunityNotificationCommentTree([
        comment('root'),
        comment('reply', 'root'),
        comment('nested-reply', 'reply'),
        comment('another-root')
      ]);

      expect(tree.map((entry) => entry.id)).toEqual(['root', 'another-root']);
      expect(tree[0].replies?.[0].id).toBe('reply');
      expect(tree[0].replies?.[0].replies?.[0].id).toBe('nested-reply');
    });

    it('keeps replies visible as roots if their parent has been deleted', () => {
      const tree = buildCommunityNotificationCommentTree([
        comment('orphan', 'deleted-parent')
      ]);

      expect(tree.map((entry) => entry.id)).toEqual(['orphan']);
    });
  });

  it('clears activity when its current version has been viewed', () => {
    expect(isCommunityNotificationUnread(post, {
      id: post.id,
      lastViewedActivityAt: post.lastActivityAt
    })).toBeFalse();
  });

  it('marks new discussion activity unread after an earlier view', () => {
    expect(isCommunityNotificationUnread({
      ...post,
      lastActivityAt: '2026-11-18T10:01:00.000Z',
      commentCount: 1
    }, {
      id: post.id,
      lastViewedActivityAt: post.lastActivityAt
    })).toBeTrue();
  });
});
