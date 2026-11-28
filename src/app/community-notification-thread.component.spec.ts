import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from './auth.service';
import {
  CommunityNotificationPost,
  CommunityNotificationService
} from './community-notification.service';
import { CommunityNotificationThreadComponent } from './community-notification-thread.component';

describe('CommunityNotificationThreadComponent reactions', () => {
  let fixture: ComponentFixture<CommunityNotificationThreadComponent>;
  let component: CommunityNotificationThreadComponent;

  const post: CommunityNotificationPost = {
    id: 'post-1',
    title: 'Announcement',
    message: 'Community update',
    audience: 'general',
    roomNumbers: [],
    recipientEmails: [],
    authorId: 'admin-1',
    createdAt: '2026-11-28T00:00:00.000Z',
    lastActivityAt: '2026-11-28T00:00:00.000Z',
    commentCount: 0
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommunityNotificationThreadComponent],
      providers: [
        {
          provide: CommunityNotificationService,
          useValue: { myReaction$: () => of(null) }
        },
        {
          provide: AuthService,
          useValue: { getCurrentUser: () => ({ role: 'tenant' }) }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CommunityNotificationThreadComponent);
    fixture.componentRef.setInput('post', post);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows the Like icon when the current user has not reacted', () => {
    const icon = fixture.nativeElement.querySelector(
      '.thread-action-cluster .thread-action-icon'
    ) as HTMLElement;

    expect(component.reactionEmoji(null)).toBe('👍');
    expect(icon.textContent?.trim()).toBe('👍');
  });

  it('shows the selected reaction icon', () => {
    expect(component.reactionEmoji('heart')).toBe('❤️');
  });

  it('renders attachment and send icons in the comment composer', () => {
    component.discussionOpen.set(true);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('.thread-icon-btn svg')).toBeTruthy();
    expect(root.querySelector('.thread-send-btn svg')).toBeTruthy();
  });

  it('opens the in-app image viewer and navigates between announcement photos', () => {
    fixture.componentRef.setInput('post', {
      ...post,
      imageUrls: ['https://example.test/one.jpg', 'https://example.test/two.jpg']
    });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const firstPhotoBtn = root.querySelector('.thread-media-link') as HTMLButtonElement;
    firstPhotoBtn.click();
    fixture.detectChanges();

    expect(root.querySelector('.thread-lightbox')).toBeTruthy();
    expect(root.querySelector('.thread-lightbox-meta')?.textContent).toContain('Photo 1 of 2');

    const nextBtn = root.querySelector('button[aria-label="Next photo"]') as HTMLButtonElement;
    nextBtn.click();
    fixture.detectChanges();
    expect(root.querySelector('.thread-lightbox-meta')?.textContent).toContain('Photo 2 of 2');

    const closeBtn = root.querySelector('button[aria-label="Close image viewer"]') as HTMLButtonElement;
    closeBtn.click();
    fixture.detectChanges();
    expect(root.querySelector('.thread-lightbox')).toBeNull();
  });
});
