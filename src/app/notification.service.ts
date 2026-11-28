import { Injectable, inject } from '@angular/core';
import { Firestore } from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import { MbHmsUser } from './auth.service';
import { SyncedCollection } from './synced-collection';

export type NotificationType = 'applications' | 'bills' | 'announcements' | 'requests';

export interface AppNotification {
  id: string;
  /** 'admin' for all administrators, or 'tenant:<email>' for one tenant. */
  recipient: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
  /** Optional in-app route to open when the notification is clicked. */
  link?: string;
}

export interface NewNotification {
  title: string;
  message: string;
  type: NotificationType;
  link?: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly store = new SyncedCollection<AppNotification>(
    inject(Firestore, { optional: true }),
    'notifications',
    'mbhms_notifications',
    'recipient',
    (email) => `tenant:${email.trim().toLowerCase()}`
  );

  recipientKey(user: Pick<MbHmsUser, 'role' | 'email'> | null): string | null {
    if (!user) {
      return null;
    }
    return user.role === 'admin' ? 'admin' : `tenant:${user.email.trim().toLowerCase()}`;
  }

  /** Newest first, only for this user. */
  forUser$(user: Pick<MbHmsUser, 'role' | 'email'> | null): Observable<AppNotification[]> {
    const key = this.recipientKey(user);
    return this.store.items$.pipe(
      map((items) =>
        items
          .filter((item) => item.recipient === key)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      )
    );
  }

  notifyAdmins(input: NewNotification): void {
    this.create('admin', input);
  }

  notifyTenant(email: string, input: NewNotification): void {
    this.create(`tenant:${email.trim().toLowerCase()}`, input);
  }

  markRead(id: string): void {
    const item = this.store.snapshot.find((entry) => entry.id === id);
    if (item && !item.read) {
      this.store.patch(id, { read: true });
    }
  }

  markAllRead(user: Pick<MbHmsUser, 'role' | 'email'> | null): void {
    const key = this.recipientKey(user);
    this.store.snapshot
      .filter((item) => item.recipient === key && !item.read)
      .forEach((item) => this.store.patch(item.id, { read: true }));
  }

  markTypeRead(
    user: Pick<MbHmsUser, 'role' | 'email'> | null,
    type: NotificationType
  ): void {
    const key = this.recipientKey(user);
    this.store.snapshot
      .filter((item) => item.recipient === key && item.type === type && !item.read)
      .forEach((item) => this.store.patch(item.id, { read: true }));
  }

  async clearAll(user: Pick<MbHmsUser, 'role' | 'email'> | null): Promise<void> {
    const key = this.recipientKey(user);
    if (!key) {
      throw new Error('Sign in before clearing notifications.');
    }

    const notificationIds = this.store.snapshot
      .filter((item) => item.recipient === key)
      .map((item) => item.id);
    await this.store.removeMany(notificationIds);
  }

  private create(recipient: string, input: NewNotification): void {
    this.store.upsert({
      id: `ntf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      recipient,
      title: input.title,
      message: input.message,
      type: input.type,
      link: input.link,
      read: false,
      createdAt: new Date().toISOString()
    });
  }
}

/** "5 min ago" style label for a notification timestamp. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'Just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString();
}
