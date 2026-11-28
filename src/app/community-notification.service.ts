import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  doc,
  docData,
  orderBy,
  query,
  setDoc,
  where
} from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';
import {
  Storage,
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes
} from '@angular/fire/storage';
import { combineLatest, distinctUntilChanged, map, Observable, of } from 'rxjs';
import { AuthService } from './auth.service';
import { compressImageFile } from './image-compression';

const maxCommunityImages = 8;
const maxCommunityImageSize = 1024 * 1024;
const allowedCommunityImageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export type CommunityNotificationAudience = 'general' | 'rooms';
export const COMMUNITY_NOTIFICATION_REACTIONS = [
  { value: 'like', label: 'Like', emoji: '👍' },
  { value: 'heart', label: 'Heart', emoji: '❤️' },
  { value: 'care', label: 'Care', emoji: '🤗' },
  { value: 'haha', label: 'Haha', emoji: '😂' },
  { value: 'wow', label: 'Wow', emoji: '😮' },
  { value: 'sad', label: 'Sad', emoji: '😢' },
  { value: 'angry', label: 'Angry', emoji: '😡' }
] as const;
export type CommunityNotificationReaction =
  typeof COMMUNITY_NOTIFICATION_REACTIONS[number]['value'];
export type CommunityNotificationReactionCounts =
  Partial<Record<CommunityNotificationReaction, number>>;

export function summarizeCommunityNotificationReactions(
  counts?: CommunityNotificationReactionCounts
): Array<{
  reaction: CommunityNotificationReaction;
  label: string;
  emoji: string;
  count: number;
}> {
  return COMMUNITY_NOTIFICATION_REACTIONS.flatMap((reaction) => {
    const count = counts?.[reaction.value] ?? 0;
    return count > 0
      ? [{
        reaction: reaction.value,
        label: reaction.label,
        emoji: reaction.emoji,
        count
      }]
      : [];
  });
}

export interface CommunityNotificationPost {
  id: string;
  title: string;
  message: string;
  audience: CommunityNotificationAudience;
  emergency?: boolean;
  roomNumbers: string[];
  recipientEmails: string[];
  authorId: string;
  createdAt: string;
  lastActivityAt: string;
  commentCount: number;
  reactionCounts?: CommunityNotificationReactionCounts;
  imageUrls?: string[];
}

export interface CommunityNotificationUserReaction {
  reaction?: CommunityNotificationReaction;
}

export interface CommunityNotificationComment {
  id: string;
  parentCommentId?: string;
  replies?: CommunityNotificationComment[];
  authorId: string;
  authorEmail: string;
  authorName: string;
  authorRole: 'admin' | 'tenant';
  body: string;
  imageUrls?: string[];
  reactionCounts?: CommunityNotificationReactionCounts;
  createdAt: string;
}

export function buildCommunityNotificationCommentTree(
  comments: CommunityNotificationComment[]
): CommunityNotificationComment[] {
  const commentsById = new Map<string, CommunityNotificationComment>();
  comments.forEach((comment) =>
    commentsById.set(comment.id, { ...comment, replies: [] })
  );
  const roots: CommunityNotificationComment[] = [];

  commentsById.forEach((comment) => {
    const parent = comment.parentCommentId
      ? commentsById.get(comment.parentCommentId)
      : undefined;
    if (parent) {
      parent.replies?.push(comment);
    } else {
      roots.push(comment);
    }
  });
  return roots;
}

export interface CommunityNotificationRead {
  id: string;
  lastViewedActivityAt: string;
}

export function isCommunityNotificationUnread(
  post: CommunityNotificationPost,
  read?: CommunityNotificationRead
): boolean {
  const lastActivity = Date.parse(post.lastActivityAt || post.createdAt);
  const lastViewed = read ? Date.parse(read.lastViewedActivityAt) : Number.NaN;
  return Number.isFinite(lastActivity) &&
    (!Number.isFinite(lastViewed) || lastActivity > lastViewed);
}

@Injectable({ providedIn: 'root' })
export class CommunityNotificationService {
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly functions = inject(Functions, { optional: true });
  private readonly storage = inject(Storage, { optional: true });
  private readonly authService = inject(AuthService);
  private readonly injector = inject(Injector);

  get posts$(): Observable<CommunityNotificationPost[]> {
    const user = this.authService.getCurrentUser();
    const firestore = this.firestore;
    if (!firestore || !user) {
      return of([]);
    }

    return runInInjectionContext(this.injector, () => {
      const posts = collection(firestore, 'communityNotifications');
      if (user.role === 'admin') {
        return collectionData(posts, { idField: 'id' })
          .pipe(map((items) => this.sortPosts(items as CommunityNotificationPost[])));
      }

      const email = user.email.trim().toLowerCase();
      const generalPosts = collectionData(
        query(posts, where('audience', '==', 'general')),
        { idField: 'id' }
      );
      const roomPosts = collectionData(
        query(posts, where('recipientEmails', 'array-contains', email)),
        { idField: 'id' }
      );
      return combineLatest([generalPosts, roomPosts]).pipe(
        map(([general, targeted]) => this.sortPosts([
          ...general,
          ...targeted
        ] as CommunityNotificationPost[]))
      );
    });
  }

  get unreadCount$(): Observable<number> {
    const user = this.authService.getCurrentUser();
    const firestore = this.firestore;
    if (!firestore || !user) {
      return of(0);
    }

    return runInInjectionContext(this.injector, () => {
      const reads = collection(
        firestore,
        'communityNotificationReads',
        user.id,
        'posts'
      );
      return combineLatest([
        this.posts$,
        collectionData(reads, { idField: 'id' }) as Observable<CommunityNotificationRead[]>
      ]).pipe(
        map(([posts, readStates]) => {
          const readsByPost = new Map(readStates.map((read) => [read.id, read]));
          return posts.filter((post) =>
            isCommunityNotificationUnread(post, readsByPost.get(post.id))
          ).length;
        }),
        distinctUntilChanged()
      );
    });
  }

  comments$(notificationId: string): Observable<CommunityNotificationComment[]> {
    const firestore = this.firestore;
    if (!firestore) {
      return of([]);
    }
    return runInInjectionContext(this.injector, () => {
      const comments = collection(
        firestore,
        'communityNotifications',
        notificationId,
        'comments'
      );
      return collectionData(query(comments, orderBy('createdAt', 'asc')), {
        idField: 'id'
      }).pipe(map((items) =>
        buildCommunityNotificationCommentTree(items as CommunityNotificationComment[])
      ));
    });
  }

  myReaction$(notificationId: string): Observable<CommunityNotificationReaction | null> {
    const user = this.authService.getCurrentUser();
    const firestore = this.firestore;
    if (!firestore || !user) {
      return of(null);
    }
    return runInInjectionContext(this.injector, () =>
      docData<CommunityNotificationUserReaction>(
        doc(
          firestore,
          'communityNotifications',
          notificationId,
          'reactions',
          user.id
        )
      )
    ).pipe(map((reaction) => reaction?.reaction ?? null));
  }

  async toggleReaction(
    notificationId: string,
    reaction: CommunityNotificationReaction
  ): Promise<void> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const toggle = httpsCallable<
      { notificationId: string; reaction: CommunityNotificationReaction },
      { reaction: CommunityNotificationReaction | null }
    >(this.functions, 'toggleCommunityNotificationReaction');
    await toggle({ notificationId, reaction });
  }

  async createPost(input: {
    title: string;
    message: string;
    audience: CommunityNotificationAudience;
    roomNumbers: string[];
    emergency?: boolean;
    photos?: File[];
  }): Promise<{ notificationId: string; lastActivityAt: string }> {
    const functions = this.functions;
    if (!functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    if (!this.firestore) {
      throw new Error('Firebase Firestore is not configured.');
    }
    const user = this.authService.getCurrentUser();
    if (!user) {
      throw new Error('Sign in before posting an announcement.');
    }

    const notificationId = doc(collection(this.firestore, 'communityNotifications')).id;
    const uploaded = await this.uploadImages(
      `community-notifications/${notificationId}/announcements/${user.id}`,
      input.photos ?? []
    );
    try {
      const create = httpsCallable<{
        title: string;
        message: string;
        audience: CommunityNotificationAudience;
        roomNumbers: string[];
        emergency: boolean;
        notificationId: string;
        imageUrls: string[];
      },
        { notificationId: string; lastActivityAt: string }
      >(functions, 'createCommunityNotification');
      const response = await create({
        title: input.title,
        message: input.message,
        audience: input.audience,
        roomNumbers: input.roomNumbers,
        emergency: input.emergency === true,
        notificationId,
        imageUrls: uploaded.urls
      });
      return response.data;
    } catch (error) {
      await this.cleanupUploadedImages(uploaded.refs);
      throw error;
    }
  }

  async addComment(input: {
    notificationId: string;
    body: string;
    parentCommentId?: string;
    photos?: File[];
  }): Promise<{ commentId: string; lastActivityAt: string }> {
    const functions = this.functions;
    if (!functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    if (!this.firestore) {
      throw new Error('Firebase Firestore is not configured.');
    }
    const user = this.authService.getCurrentUser();
    if (!user) {
      throw new Error('Sign in before replying to an announcement.');
    }

    const commentId = doc(
      collection(this.firestore, 'communityNotifications', input.notificationId, 'comments')
    ).id;
    const uploaded = await this.uploadImages(
      `community-notifications/${input.notificationId}/comments/${commentId}/${user.id}`,
      input.photos ?? []
    );
    try {
      const add = httpsCallable<{
        notificationId: string;
        body: string;
        commentId: string;
        imageUrls: string[];
        parentCommentId?: string;
      },
        { commentId: string; lastActivityAt: string }
      >(functions, 'addCommunityNotificationComment');
      const payload: {
        notificationId: string;
        body: string;
        commentId: string;
        imageUrls: string[];
        parentCommentId?: string;
      } = {
        notificationId: input.notificationId,
        body: input.body,
        commentId,
        imageUrls: uploaded.urls
      };
      if (input.parentCommentId) {
        payload.parentCommentId = input.parentCommentId;
      }
      const response = await add(payload);
      return response.data;
    } catch (error) {
      await this.cleanupUploadedImages(uploaded.refs);
      throw error;
    }
  }

  async deletePost(notificationId: string): Promise<void> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const remove = httpsCallable<{ notificationId: string }, { notificationId: string }>(
      this.functions,
      'deleteCommunityNotification'
    );
    await remove({ notificationId });
  }

  async deleteComment(
    notificationId: string,
    commentId: string
  ): Promise<{ commentId: string; lastActivityAt: string }> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const remove = httpsCallable<
      { notificationId: string; commentId: string },
      { commentId: string; lastActivityAt: string }
    >(this.functions, 'deleteCommunityNotificationComment');
    const response = await remove({ notificationId, commentId });
    return response.data;
  }

  async markViewed(notificationId: string, lastActivityAt: string): Promise<void> {
    const user = this.authService.getCurrentUser();
    if (!this.firestore || !user) {
      throw new Error('Sign in before marking a notification as viewed.');
    }
    await setDoc(
      doc(this.firestore, 'communityNotificationReads', user.id, 'posts', notificationId),
      { lastViewedActivityAt: lastActivityAt }
    );
  }

  myCommentReaction$(
    notificationId: string,
    commentId: string
  ): Observable<CommunityNotificationReaction | null> {
    const user = this.authService.getCurrentUser();
    const firestore = this.firestore;
    if (!firestore || !user) {
      return of(null);
    }
    return runInInjectionContext(this.injector, () =>
      docData<CommunityNotificationUserReaction>(
        doc(
          firestore,
          'communityNotifications',
          notificationId,
          'comments',
          commentId,
          'reactions',
          user.id
        )
      )
    ).pipe(map((reaction) => reaction?.reaction ?? null));
  }

  async toggleCommentReaction(
    notificationId: string,
    commentId: string,
    reaction: CommunityNotificationReaction
  ): Promise<void> {
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured.');
    }
    const toggle = httpsCallable<
      { notificationId: string; commentId: string; reaction: CommunityNotificationReaction },
      { reaction: CommunityNotificationReaction | null }
    >(this.functions, 'toggleCommunityNotificationCommentReaction');
    await toggle({ notificationId, commentId, reaction });
  }

  private async uploadImages(
    prefix: string,
    files: File[]
  ): Promise<{ urls: string[]; refs: ReturnType<typeof storageRef>[] }> {
    if (files.length > maxCommunityImages) {
      throw new Error(`Choose no more than ${maxCommunityImages} photos.`);
    }
    if (!files.length) {
      return { urls: [], refs: [] };
    }
    const storage = this.storage;
    if (!storage) {
      throw new Error('Firebase Storage is not configured.');
    }

    const refs: ReturnType<typeof storageRef>[] = [];
    const urls: string[] = [];
    try {
      for (const file of files) {
        if (!allowedCommunityImageTypes.includes(file.type) || file.size > 20 * 1024 * 1024) {
          throw new Error('Choose JPG, PNG, or WebP photos no larger than 20 MB each.');
        }
        const compressed = await compressImageFile(
          file,
          maxCommunityImageSize,
          'A photo could not be compressed below 1 MB. Choose a smaller image.'
        );
        const imageRef = storageRef(storage, `${prefix}/${crypto.randomUUID()}.jpg`);
        const upload = await uploadBytes(imageRef, compressed, { contentType: 'image/jpeg' });
        refs.push(upload.ref);
        urls.push(await getDownloadURL(upload.ref));
      }
      return { urls, refs };
    } catch (error) {
      await this.cleanupUploadedImages(refs);
      throw error;
    }
  }

  private async cleanupUploadedImages(refs: ReturnType<typeof storageRef>[]): Promise<void> {
    const results = await Promise.allSettled(refs.map((imageRef) => deleteObject(imageRef)));
    results.forEach((result) => {
      if (result.status === 'rejected') {
        console.error('An unused announcement photo could not be deleted:', result.reason);
      }
    });
  }

  private sortPosts(posts: CommunityNotificationPost[]): CommunityNotificationPost[] {
    return [...new Map(posts.map((post) => [post.id, post])).values()]
      .sort((first, second) =>
        second.lastActivityAt.localeCompare(first.lastActivityAt)
      );
  }
}
