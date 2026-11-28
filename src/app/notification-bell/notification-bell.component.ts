import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../auth.service';
import { AppNotification, NotificationService, timeAgo } from '../notification.service';

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './notification-bell.component.html',
  styleUrls: ['./notification-bell.component.css']
})
export class NotificationBellComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);

  open = false;
  items: AppNotification[] = [];
  isClearing = false;
  clearError = '';
  readonly timeAgo = timeAgo;

  get unreadCount(): number {
    return this.items.filter((item) => !item.read).length;
  }

  ngOnInit(): void {
    this.notificationService
      .forUser$(this.auth.getCurrentUser())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((items) => (this.items = items));
  }

  toggle(): void {
    this.open = !this.open;
  }

  async clearAll(): Promise<void> {
    if (this.isClearing || this.items.length === 0) {
      return;
    }

    this.isClearing = true;
    this.clearError = '';
    try {
      await this.notificationService.clearAll(this.auth.getCurrentUser());
    } catch (error) {
      console.error('Notifications could not be cleared from Firestore:', error);
      this.clearError = 'Could not clear notifications from Firebase. Some may already be deleted; refresh and try again.';
    } finally {
      this.isClearing = false;
    }
  }

  openItem(item: AppNotification): void {
    this.notificationService.markRead(item.id);
    this.open = false;
    if (item.link) {
      void this.router.navigateByUrl(item.link);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open && !this.host.nativeElement.contains(event.target as Node)) {
      this.open = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open = false;
  }
}
