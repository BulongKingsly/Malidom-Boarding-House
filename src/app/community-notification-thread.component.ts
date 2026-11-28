import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
  inject,
  input,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, map, Observable, of, shareReplay } from 'rxjs';
import {
  COMMUNITY_NOTIFICATION_REACTIONS,
  CommunityNotificationComment,
  CommunityNotificationPost,
  CommunityNotificationReaction,
  CommunityNotificationService,
  summarizeCommunityNotificationReactions
} from './community-notification.service';
import { AuthService } from './auth.service';

interface PendingImage {
  file: File;
  previewUrl: string;
}

interface CommentReactionState {
  reaction: CommunityNotificationReaction | null;
  emoji: string;
}

@Component({
  selector: 'app-community-notification-thread',
  imports: [CommonModule, FormsModule],
  template: `
    <article class="thread-card">
      <header class="thread-header">
        <div class="thread-header-copy">
          <span *ngIf="post().emergency" class="thread-badge thread-badge-emergency">Emergency</span>
          <h3 class="thread-title">{{ post().title }}</h3>
          <p class="thread-meta">
            <time [attr.datetime]="post().createdAt">{{ post().createdAt | date:'medium' }}</time>
            <span aria-hidden="true">·</span>
            <span>{{ post().audience === 'general' ? 'All tenants' : 'Room ' + post().roomNumbers.join(', ') }}</span>
          </p>
        </div>
        <button *ngIf="isAdmin"
          type="button"
          [disabled]="isMutating()"
          class="thread-delete-btn"
          [attr.aria-label]="'Delete announcement: ' + post().title"
          (click)="deletePost()">{{ isMutating() ? 'Working…' : 'Delete' }}</button>
      </header>

      <p *ngIf="post().message" class="thread-body">{{ post().message }}</p>

      <div *ngIf="post().imageUrls?.length"
        class="thread-media-grid"
        [class.thread-media-grid-multi]="(post().imageUrls?.length ?? 0) > 1"
        aria-label="Announcement photos">
        <button *ngFor="let imageUrl of post().imageUrls; let index = index"
          type="button"
          class="thread-media-link"
          [class.thread-media-link-featured]="post().imageUrls?.length === 3 && index === 0"
          [attr.aria-label]="'View announcement photo ' + (index + 1) + ' of ' + (post().imageUrls?.length ?? 0)"
          (click)="openImageViewer(post().imageUrls!, index, post().title)">
          <img [src]="imageUrl"
            [alt]="post().title + ' photo ' + (index + 1)"
            class="thread-media-image"
            loading="lazy" />
        </button>
      </div>

      <div *ngIf="reactionSummary(post().reactionCounts).length"
        class="thread-reaction-summary"
        role="group"
        aria-label="Announcement reaction counts">
        <span *ngFor="let item of reactionSummary(post().reactionCounts)"
          class="thread-reaction-pill"
          [attr.aria-label]="item.label + ': ' + item.count">
          <span aria-hidden="true">{{ item.emoji }}</span>
          <span>{{ item.count }}</span>
        </span>
      </div>

      <div class="thread-actions" role="group" aria-label="Announcement actions">
        <div class="thread-action-cluster">
          <button type="button"
            [disabled]="isReacting()"
            [attr.aria-label]="myReaction() ? 'Reacted: ' + (myReaction() || '') + '. Click to change or remove your reaction' : 'Like announcement'"
            [attr.aria-pressed]="!!myReaction()"
            [class.thread-action-active]="!!myReaction()"
            class="thread-action-btn"
            (pointerdown)="startReactionHold('post')"
            (pointerup)="cancelReactionHold()"
            (pointerleave)="cancelReactionHold()"
            (contextmenu)="openReactionPicker('post'); $event.preventDefault()"
            (click)="toggleLike()">
            <span aria-hidden="true" class="thread-action-icon">{{ reactionEmoji(myReaction()) }}</span>
            <span class="thread-action-label">{{ myReaction() ? 'Reacted' : 'Like' }}</span>
          </button>
          <button type="button"
            class="thread-picker-toggle"
            aria-label="More announcement reactions"
            [attr.aria-expanded]="reactionPickerFor() === 'post'"
            [disabled]="isReacting()"
            (click)="openReactionPicker('post')">+</button>
          <div *ngIf="reactionPickerFor() === 'post'"
            class="thread-reaction-picker"
            role="group" aria-label="Choose announcement reaction">
            <button *ngFor="let reaction of reactionChoices"
              type="button"
              [attr.aria-label]="reaction.label"
              [attr.title]="reaction.label"
              [attr.aria-pressed]="myReaction() === reaction.value"
              class="thread-emoji-btn"
              (click)="selectPostReaction(reaction.value)">
              {{ reaction.emoji }}
            </button>
          </div>
        </div>

        <button type="button"
          class="thread-action-btn"
          [attr.aria-label]="'Open discussion with ' + (post().commentCount || 0) + ' comments'"
          (click)="openDiscussion()">
          <span aria-hidden="true" class="thread-action-icon"><svg class="thread-action-icon-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="18" height="18"><path d="M4 5.5A3.5 3.5 0 0 1 7.5 2h9A3.5 3.5 0 0 1 20 5.5v7a3.5 3.5 0 0 1-3.5 3.5H11l-4.2 3.15A.75.75 0 0 1 5.5 18.5V16A3.5 3.5 0 0 1 4 12.5v-7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="12" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/></svg></span>
          <span class="thread-action-label">Discuss</span>
          <span *ngIf="post().commentCount" class="thread-action-count">{{ post().commentCount }}</span>
        </button>
      </div>

      <p *ngIf="statusMessage()" role="status" aria-live="polite" class="thread-status">{{ statusMessage() }}</p>
    </article>

    <div *ngIf="discussionOpen()"
      class="thread-dialog-backdrop"
      role="presentation"
      (click)="closeDiscussion()"
      (keydown.escape)="!imageViewer() && !reactionPickerFor() && closeDiscussion()">
      <section
        class="thread-dialog discussion-dialog"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="'discussion-title-' + post().id"
        [attr.aria-describedby]="'discussion-subtitle-' + post().id"
        (click)="$event.stopPropagation()">
        <header class="thread-dialog-header">
          <div class="thread-dialog-heading">
            <h2 [id]="'discussion-title-' + post().id" class="thread-dialog-title">Announcement discussion</h2>
            <p [id]="'discussion-subtitle-' + post().id" class="thread-dialog-subtitle">{{ post().title }}</p>
          </div>
          <button type="button"
            class="thread-close-btn"
            aria-label="Close discussion"
            (click)="closeDiscussion()">×</button>
        </header>

        <div class="thread-dialog-body">
          <section class="thread-dialog-post" aria-label="Announcement details">
            <p *ngIf="post().message" class="thread-dialog-message">{{ post().message }}</p>

            <div *ngIf="post().imageUrls?.length"
              class="thread-media-grid thread-media-grid-dialog"
              [class.thread-media-grid-multi]="(post().imageUrls?.length ?? 0) > 1"
              aria-label="Announcement photos">
              <button *ngFor="let imageUrl of post().imageUrls; let index = index"
                type="button"
                class="thread-media-link"
                [class.thread-media-link-featured]="post().imageUrls?.length === 3 && index === 0"
                [attr.aria-label]="'View announcement photo ' + (index + 1) + ' of ' + (post().imageUrls?.length ?? 0)"
                (click)="openImageViewer(post().imageUrls!, index, post().title)">
                <img [src]="imageUrl"
                  [alt]="post().title + ' photo ' + (index + 1)"
                  class="thread-media-image"
                  loading="lazy" />
              </button>
            </div>

            <div *ngIf="reactionSummary(post().reactionCounts).length"
              class="thread-reaction-summary"
              role="group"
              aria-label="Announcement reaction counts">
              <span *ngFor="let item of reactionSummary(post().reactionCounts)"
                class="thread-reaction-pill"
                [attr.aria-label]="item.label + ': ' + item.count">
                <span aria-hidden="true">{{ item.emoji }}</span>
                <span>{{ item.count }}</span>
              </span>
            </div>

            <div class="thread-dialog-actions" role="group" aria-label="Discussion actions">
              <div class="thread-action-cluster">
                <button type="button"
                  class="thread-action-btn"
                  [disabled]="isReacting()"
                  [attr.aria-pressed]="!!myReaction()"
                  [class.thread-action-active]="!!myReaction()"
                  (pointerdown)="startReactionHold('post')"
                  (pointerup)="cancelReactionHold()"
                  (pointerleave)="cancelReactionHold()"
                  (contextmenu)="openReactionPicker('post'); $event.preventDefault()"
                  (click)="toggleLike()">
                  <span aria-hidden="true" class="thread-action-icon">{{ reactionEmoji(myReaction()) }}</span>
                  <span class="thread-action-label">{{ myReaction() ? 'Reacted' : 'React' }}</span>
                </button>
                <button type="button"
                  class="thread-picker-toggle"
                  aria-label="More announcement reactions"
                  [disabled]="isReacting()"
                  [attr.aria-expanded]="reactionPickerFor() === 'post'"
                  (click)="openReactionPicker('post')">+</button>
                <div *ngIf="reactionPickerFor() === 'post'"
                  class="thread-reaction-picker thread-reaction-picker-dialog"
                  role="group" aria-label="Choose announcement reaction">
                  <button *ngFor="let reaction of reactionChoices"
                    type="button"
                    [attr.aria-label]="reaction.label"
                    [attr.title]="reaction.label"
                    [attr.aria-pressed]="myReaction() === reaction.value"
                    class="thread-emoji-btn"
                    (click)="selectPostReaction(reaction.value)">
                    {{ reaction.emoji }}
                  </button>
                </div>
              </div>
              <span class="thread-comment-count" aria-live="polite">
                <span aria-hidden="true" class="thread-comment-count-icon"><svg class="thread-action-icon-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="18" height="18"><path d="M4 5.5A3.5 3.5 0 0 1 7.5 2h9A3.5 3.5 0 0 1 20 5.5v7a3.5 3.5 0 0 1-3.5 3.5H11l-4.2 3.15A.75.75 0 0 1 5.5 18.5V16A3.5 3.5 0 0 1 4 12.5v-7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="12" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/></svg></span>
                {{ post().commentCount || 0 }} {{ (post().commentCount || 0) === 1 ? 'comment' : 'comments' }}
              </span>
            </div>
          </section>

          <section class="thread-comments-section" aria-label="Comments and replies">
            <h3 class="thread-section-heading">Replies</h3>
            <ng-container *ngIf="comments$ | async as comments">
              <ng-container *ngTemplateOutlet="commentTree; context: { $implicit: comments, depth: 0 }"></ng-container>
              <div *ngIf="comments.length === 0" class="thread-empty-comments" role="status">
                <p class="thread-empty-title">No replies yet</p>
                <p>Start the conversation with a comment or photo.</p>
              </div>
            </ng-container>
          </section>
        </div>

        <footer class="thread-dialog-footer">
          <div *ngIf="replyingTo() as reply" class="thread-replying" role="status">
            <span>Replying to <strong>{{ reply.authorName }}</strong></span>
            <button type="button" class="thread-inline-btn" (click)="cancelReply()">Cancel reply</button>
          </div>

          <div *ngIf="pendingCommentPhotos().length" class="thread-pending-photos" aria-label="Selected photos to attach">
            <div *ngFor="let photo of pendingCommentPhotos(); let index = index" class="thread-pending-photo">
              <img [src]="photo.previewUrl" [alt]="'Selected photo ' + (index + 1) + ' to attach'" />
              <button type="button"
                class="thread-remove-photo"
                [attr.aria-label]="'Remove selected photo ' + (index + 1)"
                (click)="removeCommentPhoto(index)">×</button>
            </div>
          </div>

          <form class="thread-composer-form" (ngSubmit)="submitComment()">
            <label [attr.for]="'comment-photo-input-' + post().id" class="sr-only">Attach photos to your comment</label>
            <input #commentPhotoInput
              [id]="'comment-photo-input-' + post().id"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              class="hidden"
              (change)="selectCommentPhotos($event)" />
            <button type="button"
              class="thread-icon-btn"
              aria-label="Attach photos"
              [disabled]="isSubmitting()"
              (click)="commentPhotoInput.click()"
              title="Attach photos">
              <svg class="thread-control-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
                focusable="false">
                <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49L14.37 1.15a4 4 0 0 1 5.66 5.66L9.41 17.43a2 2 0 0 1-2.83-2.83l9.19-9.19" />
              </svg>
            </button>

            <label [attr.for]="'comment-draft-' + post().id" class="sr-only">{{ replyingTo() ? 'Write a reply' : 'Write a comment' }}</label>
            <textarea
              #commentDraftInput
              [id]="'comment-draft-' + post().id"
              [(ngModel)]="commentDraft"
              name="comment"
              maxlength="2000"
              rows="1"
              class="thread-composer"
              [placeholder]="replyingTo() ? 'Write a reply…' : 'Write a comment…'"></textarea>

            <button type="submit"
              [disabled]="isSubmitting() || (!commentDraft.trim() && !pendingCommentPhotos().length)"
              class="thread-send-btn"
              [attr.aria-label]="isSubmitting() ? 'Sending comment' : 'Send comment or reply'">
              <svg class="thread-control-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
                focusable="false">
                <path d="m22 2-7 20-4-9-9-4 20-7Z" />
                <path d="M22 2 11 13" />
              </svg>
            </button>
          </form>

          <p class="thread-composer-hint">Photos: JPG, PNG, or WebP up to 20 MB each, up to 8 total.</p>
          <p *ngIf="statusMessage()" role="status" aria-live="polite" class="thread-status thread-status-dialog">{{ statusMessage() }}</p>
        </footer>
      </section>
    </div>

    <ng-template #commentTree let-comments let-depth="depth">
      <div class="thread-comment-list" [class.thread-comment-list-nested]="depth > 0">
        <div *ngFor="let comment of comments" class="thread-comment-item">
          <article class="thread-comment">
            <div class="thread-avatar" aria-hidden="true">{{ comment.authorName.charAt(0) }}</div>
            <div class="thread-comment-main">
              <div class="thread-comment-bubble">
                <p class="thread-comment-author">
                  <span>{{ comment.authorName }}</span>
                  <span class="thread-comment-role">{{ comment.authorRole === 'admin' ? 'Management' : 'Tenant' }}</span>
                </p>
                <p *ngIf="comment.body" class="thread-comment-body">{{ comment.body }}</p>

                <div *ngIf="comment.imageUrls?.length" class="thread-comment-images" aria-label="Comment photos">
                  <button *ngFor="let imageUrl of comment.imageUrls; let index = index"
                    type="button"
                    class="thread-media-link"
                    [attr.aria-label]="'View ' + comment.authorName + ' photo ' + (index + 1)"
                    (click)="openImageViewer(comment.imageUrls!, index, comment.authorName)">
                    <img [src]="imageUrl"
                      [alt]="comment.authorName + ' photo ' + (index + 1)"
                      loading="lazy" />
                  </button>
                </div>
              </div>

              <div class="thread-comment-meta">
                <time [attr.datetime]="comment.createdAt">{{ comment.createdAt | date:'short' }}</time>
                <button type="button" class="thread-inline-btn" (click)="startReply(comment)">Reply</button>
                <button *ngIf="canDeleteComment(comment)"
                  type="button"
                  [disabled]="isMutating()"
                  class="thread-inline-btn thread-inline-btn-danger"
                  (click)="deleteComment(comment)">Delete</button>
              </div>

              <div class="thread-comment-reactions">
                <ng-container *ngIf="commentReactionState$(comment.id) | async as reactionState">
                  <div class="thread-action-cluster thread-action-cluster-compact">
                    <button type="button"
                      class="thread-reaction-mini-btn"
                      [disabled]="isCommentReacting(comment.id)"
                      [attr.aria-pressed]="!!reactionState.reaction"
                      [class.thread-action-active]="!!reactionState.reaction"
                      [attr.aria-label]="reactionState.reaction ? 'Change or remove your comment reaction' : 'React to comment'"
                      (pointerdown)="startReactionHold(comment.id)"
                      (pointerup)="cancelReactionHold()"
                      (pointerleave)="cancelReactionHold()"
                      (contextmenu)="openReactionPicker(comment.id); $event.preventDefault()"
                      (click)="toggleCommentLike(comment.id)">
                      <span aria-hidden="true">{{ reactionState.emoji }}</span>
                    </button>
                    <button type="button"
                      class="thread-picker-toggle thread-picker-toggle-mini"
                      aria-label="More comment reactions"
                      [disabled]="isCommentReacting(comment.id)"
                      [attr.aria-expanded]="reactionPickerFor() === comment.id"
                      (click)="openReactionPicker(comment.id)">+</button>
                    <div *ngIf="reactionPickerFor() === comment.id"
                      class="thread-reaction-picker thread-reaction-picker-comment"
                      role="group" aria-label="Choose comment reaction">
                      <button *ngFor="let reaction of reactionChoices"
                        type="button"
                        [attr.aria-label]="reaction.label"
                        [attr.title]="reaction.label"
                        [attr.aria-pressed]="reactionState.reaction === reaction.value"
                        class="thread-emoji-btn thread-emoji-btn-sm"
                        (click)="selectCommentReaction(comment.id, reaction.value)">
                        {{ reaction.emoji }}
                      </button>
                    </div>
                  </div>
                </ng-container>

                <span *ngFor="let item of reactionSummary(comment.reactionCounts)"
                  class="thread-reaction-pill thread-reaction-pill-sm"
                  [attr.aria-label]="item.label + ': ' + item.count">
                  <span aria-hidden="true">{{ item.emoji }}</span>
                  <span>{{ item.count }}</span>
                </span>
              </div>

              <button *ngIf="comment.replies?.length"
                type="button"
                class="thread-replies-toggle"
                [attr.aria-expanded]="areRepliesExpanded(comment.id)"
                (click)="toggleReplies(comment.id)">
                {{ areRepliesExpanded(comment.id) ? 'Hide replies' : repliesLabel(comment) }}
              </button>

              <div *ngIf="comment.replies?.length && areRepliesExpanded(comment.id)" class="thread-replies">
                <ng-container *ngTemplateOutlet="commentTree; context: { $implicit: comment.replies, depth: depth + 1 }"></ng-container>
              </div>
            </div>
          </article>
        </div>
      </div>
    </ng-template>

    <div *ngIf="imageViewer() as viewer"
      class="thread-lightbox-backdrop"
      role="presentation"
      (click)="closeImageViewer()">
      <section class="thread-lightbox"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="viewer.label + ' photo ' + (viewer.index + 1) + ' of ' + viewer.urls.length"
        (click)="$event.stopPropagation()">
        <header class="thread-lightbox-header">
          <span class="thread-lightbox-meta">
            {{ viewer.label }} · Photo {{ viewer.index + 1 }} of {{ viewer.urls.length }}
          </span>
          <div class="thread-lightbox-controls">
            <a [href]="viewer.urls[viewer.index]" target="_blank" rel="noopener noreferrer"
              class="thread-lightbox-link">Open original</a>
            <button type="button" class="thread-lightbox-btn" aria-label="Close image viewer"
              (click)="closeImageViewer()">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </header>
        <div class="thread-lightbox-stage">
          <button *ngIf="viewer.urls.length > 1"
            type="button"
            class="thread-lightbox-btn thread-lightbox-nav thread-lightbox-nav-prev"
            aria-label="Previous photo"
            (click)="stepImageViewer(-1)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <img [src]="viewer.urls[viewer.index]"
            [alt]="viewer.label + ' photo ' + (viewer.index + 1)" />
          <button *ngIf="viewer.urls.length > 1"
            type="button"
            class="thread-lightbox-btn thread-lightbox-nav thread-lightbox-nav-next"
            aria-label="Next photo"
            (click)="stepImageViewer(1)">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
      </section>
    </div>
  `,
  styles: [`
    :host{display:block}
    .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
    .hidden{display:none}
    .thread-card{border:1px solid rgba(15,23,42,.08);border-radius:1rem;background:#fff;box-shadow:0 10px 24px rgba(15,23,42,.05);overflow:visible}
    .thread-header{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;padding:1.1rem 1.25rem .85rem}
    .thread-header-copy{min-width:0}
    .thread-badge{display:inline-flex;align-items:center;border-radius:999px;padding:.25rem .6rem;font-size:.75rem;font-weight:700;margin-bottom:.4rem}
    .thread-badge-emergency{background:#fee2e2;color:#991b1b}
    .thread-title{margin:0;font-size:1.05rem;line-height:1.35;font-weight:700;color:#0f172a;letter-spacing:-.015em;overflow-wrap:anywhere}
    .thread-meta{margin:.35rem 0 0;display:flex;flex-wrap:wrap;gap:.35rem;color:#64748b;font-size:.82rem;overflow-wrap:anywhere}
    .thread-delete-btn,.thread-inline-btn{border:0;background:transparent;color:#64748b;font:inherit;font-size:.85rem;font-weight:600;cursor:pointer;padding:.2rem .1rem;border-radius:.4rem}
    .thread-delete-btn:hover,.thread-inline-btn:hover{color:#0f172a}
    .thread-inline-btn-danger:hover,.thread-delete-btn:hover{color:#b91c1c}
    .thread-delete-btn:disabled,.thread-inline-btn:disabled,.thread-action-btn:disabled,.thread-picker-toggle:disabled,.thread-icon-btn:disabled,.thread-send-btn:disabled,.thread-reaction-mini-btn:disabled,.thread-remove-photo:disabled{opacity:.55;cursor:not-allowed}
    .thread-body,.thread-dialog-message{margin:0;padding:0 1.25rem 1rem;color:#334155;font-size:.95rem;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere}
    .thread-media-grid{display:grid;gap:.25rem;padding:0 .25rem}
    .thread-media-grid-multi{grid-template-columns:repeat(2,minmax(0,1fr))}
    .thread-media-link{display:block;min-width:0;width:100%;padding:0;border:0;background:transparent;cursor:zoom-in}
    .thread-media-link-featured{grid-column:1 / -1}
    .thread-media-image{display:block;width:100%;max-height:28rem;min-height:10rem;object-fit:cover;background:#f1f5f9}
    .thread-media-grid-dialog .thread-media-image{max-height:24rem}
    .thread-reaction-summary{display:flex;flex-wrap:wrap;gap:.4rem;padding:.75rem 1.25rem 0}
    .thread-reaction-pill{display:inline-flex;align-items:center;gap:.3rem;border-radius:999px;background:#f8fafc;padding:.25rem .55rem;font-size:.78rem;color:#475569}
    .thread-reaction-pill-sm{font-size:.72rem;padding:.15rem .45rem}
    .thread-actions,.thread-dialog-actions{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem 1rem;border-top:1px solid #e5e7eb;padding:.6rem 1rem;margin-top:.75rem}
    .thread-dialog-actions{margin-top:0;border-top:1px solid #e5e7eb;border-bottom:1px solid #e5e7eb;padding:.6rem 1.25rem}
    .thread-action-cluster{position:relative;display:inline-flex;align-items:center;gap:.2rem}
    .thread-action-cluster-compact{gap:.15rem}
    .thread-action-btn,.thread-reaction-mini-btn{display:inline-flex;align-items:center;gap:.4rem;min-height:2.5rem;border:0;border-radius:.75rem;background:transparent;color:#475569;padding:0 .55rem;font:inherit;cursor:pointer}
    .thread-action-btn:hover,.thread-reaction-mini-btn:hover{background:#f8fafc;color:#0f172a}
    .thread-action-active{background:#fef2f2;color:#991b1b}
    .thread-action-icon{font-size:1.05rem;line-height:1}
    .thread-action-label{font-size:.9rem;font-weight:600}
    .thread-action-count{display:inline-flex;align-items:center;justify-content:center;min-width:1.4rem;height:1.4rem;border-radius:999px;background:#e2e8f0;color:#334155;font-size:.75rem;font-weight:700;padding:0 .35rem}
    .thread-picker-toggle,.thread-close-btn,.thread-icon-btn,.thread-send-btn,.thread-remove-photo{display:inline-grid;place-items:center;border:0;cursor:pointer}
    .thread-picker-toggle{width:1.6rem;height:1.6rem;border-radius:999px;background:#fff;color:#64748b;box-shadow:0 1px 2px rgba(15,23,42,.12)}
    .thread-picker-toggle-mini{width:1.35rem;height:1.35rem;font-size:.7rem}
    .thread-reaction-picker{position:absolute;left:0;bottom:calc(100% + .4rem);z-index:20;display:flex;gap:.25rem;padding:.4rem;border:1px solid #e2e8f0;border-radius:999px;background:#fff;box-shadow:0 12px 28px rgba(15,23,42,.16)}
    .thread-reaction-picker-dialog,.thread-reaction-picker-comment{bottom:calc(100% + .25rem)}
    .thread-emoji-btn{width:2.4rem;height:2.4rem;border:0;border-radius:999px;background:transparent;font-size:1.35rem;cursor:pointer}
    .thread-emoji-btn-sm{width:2rem;height:2rem;font-size:1.1rem}
    .thread-emoji-btn:hover{background:#f1f5f9}
    .thread-status{margin:0;padding:0 1.25rem 1rem;color:#475569;font-size:.85rem}
    .thread-status-dialog{padding:.5rem 0 0;color:#b91c1c}
    .thread-dialog-backdrop{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.6);padding:.75rem}
    .thread-dialog{display:flex;flex-direction:column;width:min(48rem,100%);max-height:92vh;overflow:hidden;border:1px solid rgba(15,23,42,.08);border-radius:1rem;background:#fff;box-shadow:0 24px 48px rgba(15,23,42,.24)}
    .thread-dialog-header{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;padding:.9rem 1rem;border-bottom:1px solid #e5e7eb}
    .thread-dialog-heading{min-width:0}
    .thread-dialog-title{margin:0;font-size:1rem;font-weight:700;color:#0f172a}
    .thread-dialog-subtitle{margin:.15rem 0 0;color:#64748b;font-size:.88rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .thread-close-btn{width:2.25rem;height:2.25rem;border-radius:999px;background:#f1f5f9;color:#475569;font-size:1.25rem;flex:0 0 auto}
    .thread-close-btn:hover{background:#e2e8f0;color:#0f172a}
    .thread-dialog-body{min-height:0;flex:1;overflow:auto;background:#fff}
    .thread-dialog-post{padding-top:.85rem}
    .thread-comments-section{padding:1rem 0 1.25rem}
    .thread-section-heading{margin:0;padding:0 1.25rem .5rem;font-size:.95rem;font-weight:700;color:#0f172a}
    .thread-empty-comments{margin:.5rem 1.25rem 0;padding:1rem;border:1px dashed #cbd5e1;border-radius:.9rem;background:#f8fafc;color:#64748b;text-align:center}
    .thread-empty-title{margin:0 0 .2rem;font-weight:700;color:#334155}
    .thread-comment-list{display:grid;gap:.25rem}
    .thread-comment-list-nested{gap:.15rem}
    .thread-comment-item{padding:.5rem 1rem 0}
    .thread-comment-list-nested .thread-comment-item{padding-left:0;padding-right:0}
    .thread-comment{display:flex;align-items:flex-start;gap:.65rem}
    .thread-avatar{width:2.25rem;height:2.25rem;border-radius:999px;background:#e2e8f0;color:#475569;display:grid;place-items:center;font-size:.85rem;font-weight:700;flex:0 0 auto}
    .thread-comment-main{min-width:0;flex:1}
    .thread-comment-bubble{display:inline-block;max-width:100%;border-radius:1rem;background:#f1f5f9;padding:.65rem .85rem}
    .thread-comment-author{margin:0;display:flex;flex-wrap:wrap;gap:.35rem;font-size:.8rem;font-weight:700;color:#1e293b}
    .thread-comment-role{font-weight:500;color:#64748b}
    .thread-comment-body{margin:.25rem 0 0;white-space:pre-wrap;color:#1f2937;font-size:.93rem;line-height:1.55}
    .thread-comment-images{margin-top:.5rem;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.25rem;max-width:32rem}
    .thread-comment-images a{display:block}
    .thread-comment-images img{display:block;width:100%;max-height:16rem;object-fit:cover;border-radius:.75rem;background:#e2e8f0}
    .thread-comment-meta,.thread-comment-reactions{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .75rem;padding:.3rem .4rem 0;color:#64748b;font-size:.78rem}
    .thread-comment-reactions{position:relative}
    .thread-reaction-mini-btn{min-height:1.9rem;padding:0 .45rem;font-size:.95rem}
    .thread-replies-toggle{margin:.35rem .4rem 0;border:0;background:transparent;color:#475569;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer;padding:.1rem 0}
    .thread-replies{margin-top:.35rem;padding-left:.65rem;border-left:2px solid #e2e8f0}
    .thread-dialog-footer{border-top:1px solid #e5e7eb;background:#fff;padding:.85rem 1rem}
    .thread-replying{display:flex;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.5rem;padding:.45rem .6rem;border-radius:.7rem;background:#f8fafc;color:#475569;font-size:.82rem}
    .thread-pending-photos{display:flex;gap:.5rem;overflow:auto;margin-bottom:.5rem;padding-bottom:.1rem}
    .thread-pending-photo{position:relative;flex:0 0 auto}
    .thread-pending-photo img{width:4rem;height:4rem;object-fit:cover;border-radius:.7rem;display:block;background:#e2e8f0}
    .thread-remove-photo{position:absolute;top:-.3rem;right:-.3rem;width:1.3rem;height:1.3rem;border-radius:999px;background:#0f172a;color:#fff;font-size:.8rem}
    .thread-composer-form{display:flex;align-items:flex-end;gap:.5rem}
    .thread-icon-btn,.thread-send-btn{width:2.5rem;height:2.5rem;border-radius:999px;flex:0 0 auto}
    .thread-control-icon{display:block;width:1.15rem;height:1.15rem;flex:0 0 auto}
    .thread-icon-btn{background:transparent;color:#64748b;font-size:1.2rem}
    .thread-icon-btn:hover{background:#f1f5f9;color:#0f172a}
    .thread-composer{flex:1;min-height:2.5rem;max-height:7rem;resize:vertical;border:0;border-radius:1.25rem;background:#f1f5f9;padding:.6rem .9rem;font:inherit;font-size:.92rem;color:#0f172a}
    .thread-composer:focus{outline:2px solid #fecaca;outline-offset:1px;background:#fff}
    .thread-send-btn{background:#b91c1c;color:#fff;font-size:1rem}
    .thread-send-btn:hover:not(:disabled){background:#991b1b}
    .thread-composer-hint{margin:.4rem 0 0;color:#64748b;font-size:.75rem}
    .thread-comment-count{display:inline-flex;align-items:center;gap:.4rem;color:#64748b;font-size:.88rem}
    .thread-action-btn:focus-visible,.thread-picker-toggle:focus-visible,.thread-emoji-btn:focus-visible,.thread-close-btn:focus-visible,.thread-icon-btn:focus-visible,.thread-send-btn:focus-visible,.thread-reaction-mini-btn:focus-visible,.thread-inline-btn:focus-visible,.thread-delete-btn:focus-visible,.thread-replies-toggle:focus-visible,.thread-remove-photo:focus-visible,.thread-media-link:focus-visible{outline:3px solid rgba(59,130,246,.35);outline-offset:2px}
    @media (max-width:640px){
      .thread-header,.thread-body,.thread-dialog-message,.thread-status,.thread-reaction-summary,.thread-section-heading{padding-left:1rem;padding-right:1rem}
      .thread-actions{padding-left:.75rem;padding-right:.75rem;gap:.5rem}
      .thread-dialog-backdrop{padding:.35rem;align-items:flex-end}
      .thread-dialog{max-height:96vh;border-bottom-left-radius:.75rem;border-bottom-right-radius:.75rem}
      .thread-dialog-actions,.thread-dialog-footer,.thread-dialog-header{padding-left:.85rem;padding-right:.85rem}
      .thread-comment-item{padding-left:.75rem;padding-right:.75rem}
      .thread-media-grid-multi,.thread-comment-images{grid-template-columns:1fr}
      .thread-comment-bubble{max-width:100%}
      .thread-reaction-picker{max-width:calc(100vw - 2rem);flex-wrap:wrap;border-radius:1rem}
    }
    @media(max-width:430px){
      .thread-dialog-backdrop{padding:0}
      .thread-dialog{width:100%;height:100dvh;max-height:100dvh;border-radius:0}
      .thread-dialog-header{padding:.75rem}
      .thread-close-btn{width:44px;height:44px}
      .thread-comment-item{padding:.45rem .65rem 0}
      .thread-comment-list-nested .thread-comment-item{padding-left:.35rem}
      .thread-avatar{width:2rem;height:2rem}
      .thread-comment{gap:.45rem}
      .thread-comment-bubble{width:100%;padding:.55rem .65rem}
      .thread-comment-author{overflow-wrap:anywhere}
      .thread-comment-body{overflow-wrap:anywhere;word-break:break-word}
      .thread-comment-meta,.thread-comment-reactions{gap:.35rem}
      .thread-inline-btn,.thread-replies-toggle{min-height:44px}
      .thread-action-btn,.thread-reaction-mini-btn{min-height:44px}
      .thread-picker-toggle{width:44px;height:44px}
      .thread-picker-toggle-mini{width:44px;height:44px}
      .thread-reaction-picker{left:0;right:auto;max-width:calc(100vw - 2rem)}
      .thread-reaction-picker-comment{left:0;right:auto;max-width:min(19rem,calc(100vw - 4.5rem))}
      .thread-dialog-footer{padding:.65rem}
      .thread-composer-form{align-items:flex-end}
      .thread-composer{min-height:44px;max-width:calc(100vw - 7.5rem)}
      .thread-icon-btn,.thread-send-btn{width:44px;height:44px}
      .thread-pending-photo img{width:64px;height:64px}
      .thread-replying{align-items:flex-start}
      .thread-replying strong{overflow-wrap:anywhere}
    }
  `],

  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CommunityNotificationThreadComponent implements OnInit {
  readonly post = input.required<CommunityNotificationPost>();
  readonly reactionChoices = COMMUNITY_NOTIFICATION_REACTIONS;
  comments$: Observable<CommunityNotificationComment[]> = of([]);
  discussionOpen = signal(false);
  isSubmitting = signal(false);
  isReacting = signal(false);
  isMutating = signal(false);
  replyingTo = signal<CommunityNotificationComment | null>(null);
  myReaction = signal<CommunityNotificationReaction | null>(null);
  reactionPickerFor = signal<string | null>(null);
  expandedCommentIds = signal<Set<string>>(new Set());
  commentReactionsInFlight = signal<Set<string>>(new Set());
  pendingCommentPhotos = signal<PendingImage[]>([]);
  imageViewer = signal<{ urls: string[]; index: number; label: string } | null>(null);
  statusMessage = signal('');
  commentDraft = '';

  @ViewChild('commentDraftInput')
  private commentDraftInput?: ElementRef<HTMLTextAreaElement>;

  private readonly notificationService = inject(CommunityNotificationService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly commentReactionStreams =
    new Map<string, Observable<CommentReactionState>>();
  private reactionHoldTimer: ReturnType<typeof setTimeout> | null = null;
  private suppressReactionClickFor: string | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.cancelReactionHold();
      this.clearCommentPhotos();
    });
  }

  ngOnInit(): void {
    this.notificationService.myReaction$(this.post().id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (reaction) => this.myReaction.set(reaction),
        error: (error: unknown) => {
          console.error('Announcement reaction could not be loaded:', error);
          this.statusMessage.set('Your reaction could not be loaded.');
        }
      });
  }

  get isAdmin(): boolean {
    return this.auth.getCurrentUser()?.role === 'admin';
  }

  reactionEmoji(reaction: CommunityNotificationReaction | null): string {
    return COMMUNITY_NOTIFICATION_REACTIONS.find((choice) => choice.value === reaction)?.emoji ?? '👍';
  }

  reactionSummary(counts?: CommunityNotificationPost['reactionCounts']): Array<{
    label: string;
    emoji: string;
    count: number;
  }> {
    return summarizeCommunityNotificationReactions(counts);
  }

  commentReactionState$(commentId: string): Observable<CommentReactionState> {
    const stream = this.commentReactionStreams.get(commentId);
    if (stream) {
      return stream;
    }
    const reaction$ = this.notificationService.myCommentReaction$(this.post().id, commentId)
      .pipe(
        map((reaction) => ({ reaction, emoji: this.reactionEmoji(reaction) })),
        shareReplay({ bufferSize: 1, refCount: true })
      );
    this.commentReactionStreams.set(commentId, reaction$);
    return reaction$;
  }

  isCommentReacting(commentId: string): boolean {
    return this.commentReactionsInFlight().has(commentId);
  }

  startReactionHold(target: string): void {
    this.cancelReactionHold();
    this.suppressReactionClickFor = null;
    this.reactionHoldTimer = setTimeout(() => {
      this.suppressReactionClickFor = target;
      this.reactionPickerFor.set(target);
    }, 450);
  }

  cancelReactionHold(): void {
    if (this.reactionHoldTimer) {
      clearTimeout(this.reactionHoldTimer);
      this.reactionHoldTimer = null;
    }
  }

  async toggleLike(): Promise<void> {
    if (this.consumeLongPress('post')) {
      return;
    }
    await this.selectPostReaction(this.myReaction() === 'like' ? null : 'like');
  }

  async selectPostReaction(reaction: CommunityNotificationReaction | null): Promise<void> {
    this.reactionPickerFor.set(null);
    const current = this.myReaction();
    const next = reaction ?? current;
    if (!next || reaction === current || this.isReacting()) {
      return;
    }
    this.isReacting.set(true);
    this.statusMessage.set('');
    try {
      await this.notificationService.toggleReaction(this.post().id, next);
    } catch (error) {
      console.error('Announcement reaction could not be saved:', error);
      this.statusMessage.set('Your reaction could not be saved. Please try again.');
    } finally {
      this.isReacting.set(false);
    }
  }

  async toggleCommentLike(commentId: string): Promise<void> {
    if (this.consumeLongPress(commentId)) {
      return;
    }
    const current = await firstValueFrom(
      this.notificationService.myCommentReaction$(this.post().id, commentId)
    );
    await this.selectCommentReaction(commentId, current === 'like' ? null : 'like');
  }

  async selectCommentReaction(
    commentId: string,
    reaction: CommunityNotificationReaction | null
  ): Promise<void> {
    this.reactionPickerFor.set(null);
    const inFlight = new Set(this.commentReactionsInFlight());
    if (inFlight.has(commentId)) {
      return;
    }
    const currentReaction = await firstValueFrom(
      this.notificationService.myCommentReaction$(this.post().id, commentId)
    );
    const next = reaction ?? currentReaction;
    if (!next || reaction === currentReaction) {
      return;
    }
    inFlight.add(commentId);
    this.commentReactionsInFlight.set(inFlight);
    try {
      await this.notificationService.toggleCommentReaction(
        this.post().id,
        commentId,
        next
      );
    } catch (error) {
      console.error('Comment reaction could not be saved:', error);
      this.statusMessage.set('Your reaction could not be saved. Please try again.');
    } finally {
      const current = new Set(this.commentReactionsInFlight());
      current.delete(commentId);
      this.commentReactionsInFlight.set(current);
    }
  }

  openReactionPicker(target: string): void {
    this.cancelReactionHold();
    this.reactionPickerFor.update((current) => current === target ? null : target);
  }

  private consumeLongPress(target: string): boolean {
    if (this.suppressReactionClickFor !== target) {
      return false;
    }
    this.suppressReactionClickFor = null;
    return true;
  }

  canDeleteComment(comment: CommunityNotificationComment): boolean {
    const user = this.auth.getCurrentUser();
    return user?.role === 'admin' || comment.authorId === user?.id;
  }

  openDiscussion(): void {
    this.discussionOpen.set(true);
    this.comments$ = this.notificationService.comments$(this.post().id);
    void this.markViewed();
  }

  closeDiscussion(): void {
    this.discussionOpen.set(false);
    this.reactionPickerFor.set(null);
    this.imageViewer.set(null);
  }

  openImageViewer(urls: string[], index: number, label: string): void {
    if (!urls.length) {
      return;
    }
    this.reactionPickerFor.set(null);
    this.imageViewer.set({
      urls,
      index: Math.max(0, Math.min(index, urls.length - 1)),
      label: label || 'Photo'
    });
  }

  closeImageViewer(): void {
    this.imageViewer.set(null);
  }

  stepImageViewer(delta: number): void {
    this.imageViewer.update((viewer) => {
      if (!viewer || viewer.urls.length <= 1) {
        return viewer;
      }
      const nextIndex = (viewer.index + delta + viewer.urls.length) % viewer.urls.length;
      return { ...viewer, index: nextIndex };
    });
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    const viewer = this.imageViewer();
    if (viewer) {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.closeImageViewer();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        this.stepImageViewer(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        this.stepImageViewer(1);
      }
      return;
    }
    if (event.key === 'Escape' && this.reactionPickerFor()) {
      event.preventDefault();
      this.reactionPickerFor.set(null);
    }
  }

  toggleReplies(commentId: string): void {
    this.expandedCommentIds.update((ids) => {
      const updated = new Set(ids);
      if (updated.has(commentId)) {
        updated.delete(commentId);
      } else {
        updated.add(commentId);
      }
      return updated;
    });
  }

  areRepliesExpanded(commentId: string): boolean {
    return this.expandedCommentIds().has(commentId);
  }

  repliesLabel(comment: CommunityNotificationComment): string {
    const count = comment.replies?.length ?? 0;
    return count === 1 ? 'View 1 reply' : `View ${count} replies`;
  }

  startReply(comment: CommunityNotificationComment): void {
    this.replyingTo.set(comment);
    queueMicrotask(() => this.commentDraftInput?.nativeElement.focus());
  }

  cancelReply(): void {
    this.replyingTo.set(null);
  }

  selectCommentPhotos(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }
    const existing = this.pendingCommentPhotos();
    const availableSlots = 8 - existing.length;
    const selected = Array.from(input.files ?? []);
    input.value = '';
    const valid = selected.filter((file) =>
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) &&
      file.size <= 20 * 1024 * 1024
    );
    if (valid.length !== selected.length) {
      this.statusMessage.set('Choose JPG, PNG, or WebP photos no larger than 20 MB each.');
    } else {
      this.statusMessage.set('');
    }
    if (availableSlots <= 0) {
      this.statusMessage.set('A reply can include up to 8 photos.');
      return;
    }
    if (valid.length > availableSlots) {
      this.statusMessage.set('A reply can include up to 8 photos. Only the remaining spaces were added.');
    }
    const added = valid.slice(0, availableSlots).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file)
    }));
    this.pendingCommentPhotos.set([...existing, ...added]);
  }

  removeCommentPhoto(index: number): void {
    const photos = this.pendingCommentPhotos();
    this.revokePreview(photos[index]?.previewUrl);
    this.pendingCommentPhotos.set(photos.filter((_, photoIndex) => photoIndex !== index));
  }

  async deletePost(): Promise<void> {
    if (!this.isAdmin || this.isMutating()) {
      return;
    }
    if (!window.confirm('Delete this announcement and all of its replies?')) {
      return;
    }
    this.isMutating.set(true);
    try {
      await this.notificationService.deletePost(this.post().id);
      this.statusMessage.set('Announcement deleted.');
    } catch (error) {
      console.error('Announcement could not be deleted:', error);
      this.statusMessage.set('The announcement could not be deleted.');
    } finally {
      this.isMutating.set(false);
    }
  }

  async deleteComment(comment: CommunityNotificationComment): Promise<void> {
    if (!this.canDeleteComment(comment) || this.isMutating()) {
      return;
    }
    if (!window.confirm('Delete this reply? Replies to it will remain in the discussion.')) {
      return;
    }
    this.isMutating.set(true);
    try {
      const result = await this.notificationService.deleteComment(this.post().id, comment.id);
      await this.notificationService.markViewed(this.post().id, result.lastActivityAt);
    } catch (error) {
      console.error('Reply could not be deleted:', error);
      this.statusMessage.set('The reply could not be deleted.');
    } finally {
      this.isMutating.set(false);
    }
  }

  async submitComment(): Promise<void> {
    const body = this.commentDraft.trim();
    const photos = this.pendingCommentPhotos();
    if ((!body && !photos.length) || this.isSubmitting()) {
      return;
    }
    this.isSubmitting.set(true);
    this.statusMessage.set('');
    try {
      const result = await this.notificationService.addComment({
        notificationId: this.post().id,
        body,
        parentCommentId: this.replyingTo()?.id,
        photos: photos.map((photo) => photo.file)
      });
      this.commentDraft = '';
      this.replyingTo.set(null);
      this.clearCommentPhotos();
      try {
        await this.notificationService.markViewed(this.post().id, result.lastActivityAt);
      } catch (error) {
        console.error('Notification read state could not be saved:', error);
        this.statusMessage.set('Your reply was sent, but its read status could not be saved.');
      }
    } catch (error) {
      console.error('Notification reply could not be sent:', error);
      this.statusMessage.set(error instanceof Error
        ? error.message
        : 'Your reply could not be sent. Please try again.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  private clearCommentPhotos(): void {
    this.pendingCommentPhotos().forEach((photo) => this.revokePreview(photo.previewUrl));
    this.pendingCommentPhotos.set([]);
  }

  private revokePreview(url?: string): void {
    if (url?.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  private async markViewed(): Promise<void> {
    try {
      await this.notificationService.markViewed(this.post().id, this.post().lastActivityAt);
      this.statusMessage.set('');
    } catch (error) {
      console.error('Notification read state could not be saved:', error);
      this.statusMessage.set('The discussion opened, but its read status could not be saved.');
    }
  }
}
