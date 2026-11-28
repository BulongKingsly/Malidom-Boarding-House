import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CommunityNotificationThreadComponent } from '../community-notification-thread.component';
import { CommunityNotificationService } from '../community-notification.service';

@Component({
  selector: 'app-tenant-announcements',
  standalone: true,
  imports: [CommonModule, CommunityNotificationThreadComponent],
  template: `
    <section class="mx-auto max-w-5xl space-y-5">
      <header class="page-header-card">
        <div>
          <p class="eyebrow">Tenant</p>
          <h1 class="page-title">Announcements</h1>
          <p class="page-subtitle">
            Notices from management and community discussions relevant to your stay.
          </p>
        </div>
      </header>

      <ng-container *ngIf="posts$ | async as posts; else loadingState">
        <div class="feed-list" *ngIf="posts.length > 0; else emptyState">
          <app-community-notification-thread
            *ngFor="let post of posts"
            [post]="post">
          </app-community-notification-thread>
        </div>

        <ng-template #emptyState>
          <div class="empty-state" role="status">
            <h2>No announcements yet</h2>
            <p>There are no announcements for you right now. New notices from management will appear here.</p>
          </div>
        </ng-template>
      </ng-container>

      <ng-template #loadingState>
        <div class="empty-state" role="status">
          <h2>Loading announcements…</h2>
          <p>Please wait while we fetch the latest notices.</p>
        </div>
      </ng-template>
    </section>
  `,
  styles: [`
    :host {
      display: block;
    }

    .page-header-card {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      padding: 22px 24px;
      border: 1px solid #e7e5e4;
      border-radius: 20px;
      background: linear-gradient(180deg, #ffffff 0%, #fcfcfb 100%);
      box-shadow: 0 8px 24px rgba(28, 25, 23, 0.05);
    }

    .eyebrow {
      margin: 0 0 6px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #9f1239;
    }

    .page-title {
      margin: 0;
      font-size: clamp(1.55rem, 2vw, 1.9rem);
      line-height: 1.15;
      font-weight: 700;
      letter-spacing: -0.03em;
      color: #111827;
    }

    .page-subtitle {
      margin: 6px 0 0;
      font-size: 0.95rem;
      line-height: 1.5;
      color: #6b7280;
      max-width: 62ch;
    }

    .feed-list {
      display: grid;
      gap: 20px;
    }

    .empty-state {
      padding: 28px 24px;
      border: 1px dashed #d6d3d1;
      border-radius: 18px;
      background: #fff;
      text-align: center;
      box-shadow: 0 4px 14px rgba(28, 25, 23, 0.03);
    }

    .empty-state h2 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 600;
      color: #1f2937;
    }

    .empty-state p {
      margin: 8px auto 0;
      max-width: 56ch;
      font-size: 0.93rem;
      line-height: 1.55;
      color: #6b7280;
    }

    @media (max-width: 640px) {
      .page-header-card,
      .empty-state {
        padding: 18px 16px;
        border-radius: 16px;
      }
    }

    @media (max-width: 430px) {
      .page-header-card,
      .empty-state {
        padding: 14px;
      }
      .feed-list {
        gap: 16px;
      }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantNotificationsComponent {
  readonly posts$ = inject(CommunityNotificationService).posts$;
}
