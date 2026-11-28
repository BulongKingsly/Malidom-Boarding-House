import { Component, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  CommunityNotificationAudience,
  CommunityNotificationService
} from '../community-notification.service';
import { CommunityNotificationThreadComponent } from '../community-notification-thread.component';
import { TenantService } from '../tenant-management/tenant.service';

interface AnnouncementPhoto {
  file: File;
  previewUrl: string;
}

@Component({
  selector: 'app-announcement-management',
  standalone: true,
  imports: [CommonModule, FormsModule, CommunityNotificationThreadComponent],
  templateUrl: './announcement-management.component.html',
  styleUrls: ['./announcement-management.component.css']
})
export class AnnouncementManagementComponent {
  private readonly tenantService = inject(TenantService);
  private readonly communityNotifications = inject(CommunityNotificationService);
  private readonly destroyRef = inject(DestroyRef);
  readonly posts$ = this.communityNotifications.posts$;
  activeRooms: string[] = [];
  selectedPhotos: AnnouncementPhoto[] = [];
  newTitle = '';
  newMessage = '';
  targetAudience: CommunityNotificationAudience = 'general';
  isEmergency = false;
  selectedRoomNumbers: string[] = [];
  statusMessage = '';
  isPosting = false;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearPhotos());
    this.tenantService.tenants$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((tenants) => {
        this.activeRooms = [...new Set(tenants
          .filter((tenant) => tenant.status === 'active' && tenant.roomNumber.trim())
          .map((tenant) => tenant.roomNumber.trim()))]
          .sort((first, second) => Number(first) - Number(second));
        this.selectedRoomNumbers = this.selectedRoomNumbers
          .filter((roomNumber) => this.activeRooms.includes(roomNumber));
      });
  }

  toggleRoom(roomNumber: string, checked: boolean): void {
    this.selectedRoomNumbers = checked
      ? [...new Set([...this.selectedRoomNumbers, roomNumber])]
      : this.selectedRoomNumbers.filter((selected) => selected !== roomNumber);
  }

  toggleRoomFromEvent(roomNumber: string, event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.toggleRoom(roomNumber, event.target.checked);
    }
  }

  selectPhotos(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }
    const selected = Array.from(input.files ?? []);
    input.value = '';
    const valid = selected.filter((file) =>
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) &&
      file.size <= 20 * 1024 * 1024
    );
    if (valid.length !== selected.length) {
      this.statusMessage = 'Choose JPG, PNG, or WebP photos no larger than 20 MB each.';
    }
    const slots = 8 - this.selectedPhotos.length;
    if (slots <= 0) {
      this.statusMessage = 'An announcement can include up to 8 photos.';
      return;
    }
    if (valid.length > slots) {
      this.statusMessage = 'An announcement can include up to 8 photos. Only the remaining spaces were added.';
    }
    this.selectedPhotos = [
      ...this.selectedPhotos,
      ...valid.slice(0, slots).map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file)
      }))
    ];
  }

  removePhoto(index: number): void {
    const photo = this.selectedPhotos[index];
    this.revokePreview(photo?.previewUrl);
    this.selectedPhotos = this.selectedPhotos.filter((_, photoIndex) => photoIndex !== index);
  }

  async postNotification(): Promise<void> {
    if (this.isPosting) {
      return;
    }
    const title = this.newTitle.trim();
    const message = this.newMessage.trim();
    if (!title || !message) {
      this.statusMessage = 'Enter a title and message before posting.';
      return;
    }
    if (this.targetAudience === 'rooms' && this.selectedRoomNumbers.length === 0) {
      this.statusMessage = 'Select at least one room for a room-specific announcement.';
      return;
    }

    this.isPosting = true;
    this.statusMessage = '';
    try {
      const { notificationId, lastActivityAt } = await this.communityNotifications.createPost({
        title,
        message,
        audience: this.targetAudience,
        emergency: this.isEmergency,
        roomNumbers: this.targetAudience === 'rooms' ? this.selectedRoomNumbers : [],
        photos: this.selectedPhotos.map((photo) => photo.file)
      });
      try {
        await this.communityNotifications.markViewed(notificationId, lastActivityAt);
      } catch (error) {
        console.error('New notification read state could not be saved:', error);
      }
      this.statusMessage = 'Announcement posted.';
      this.newTitle = '';
      this.newMessage = '';
      this.clearPhotos();
      this.selectedRoomNumbers = [];
      this.targetAudience = 'general';
      this.isEmergency = false;
    } catch (error) {
      console.error('Notification could not be posted:', error);
      this.statusMessage = error instanceof Error
        ? error.message
        : 'The announcement could not be posted. Please try again.';
    } finally {
      this.isPosting = false;
    }
  }

  private clearPhotos(): void {
    this.selectedPhotos.forEach((photo) => this.revokePreview(photo.previewUrl));
    this.selectedPhotos = [];
  }

  private revokePreview(url?: string): void {
    if (url?.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }
}
