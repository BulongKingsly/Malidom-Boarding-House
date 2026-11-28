import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Room, TenantService } from '../tenant-management/tenant.service';

@Component({
  selector: 'app-landing-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './landing-page.component.html',
  styleUrl: './landing-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingPageComponent {
  private readonly tenantService = inject(TenantService);
  private readonly rooms = toSignal(this.tenantService.rooms$, { initialValue: [] as Room[] });

  readonly selectedGalleryRoom = signal<Room | null>(null);
  readonly selectedPhotoIndex = signal(0);
  readonly galleryPhotos = computed(() => {
    const room = this.selectedGalleryRoom();
    return room ? this.photosForRoom(room) : [];
  });

  readonly availableRooms = computed(() =>
    this.rooms()
      .filter((room) => this.tenantService.isRoomAvailable(room))
      .sort((first, second) => first.number - second.number)
  );

  monthlyRent(room: Room): number {
    const totalRent = room.monthlyRent ?? this.tenantService.getCalculatedRent({
      roomType: room.roomType,
      roomNumber: room.number
    });
    const currentOccupants = room.currentOccupants ?? 0;
    return this.tenantService.calculateRoomChargeShare(
      room,
      totalRent,
      currentOccupants === 0 ? 1 : 0
    );
  }

  roomCapacity(room: Room): number {
    return this.tenantService.getRoomCapacity(room);
  }

  rentUnitLabel(room: Room): string {
    return room.roomType === 'Shared' ? '/ person / month' : '/ room / month';
  }

  photosForRoom(room: Room): string[] {
    if (room.imageUrls?.length) {
      return room.imageUrls;
    }
    return room.imageUrl ? [room.imageUrl] : [];
  }

  openGallery(room: Room, photoIndex = 0): void {
    const photos = this.photosForRoom(room);
    if (photos.length < 2) {
      return;
    }
    this.selectedGalleryRoom.set(room);
    this.selectedPhotoIndex.set(photoIndex);
  }

  closeGallery(): void {
    this.selectedGalleryRoom.set(null);
    this.selectedPhotoIndex.set(0);
  }

  showPreviousPhoto(): void {
    const photoCount = this.galleryPhotos().length;
    if (photoCount) {
      this.selectedPhotoIndex.update((index) => (index - 1 + photoCount) % photoCount);
    }
  }

  showNextPhoto(): void {
    const photoCount = this.galleryPhotos().length;
    if (photoCount) {
      this.selectedPhotoIndex.update((index) => (index + 1) % photoCount);
    }
  }

  selectPhoto(index: number): void {
    this.selectedPhotoIndex.set(index);
  }
}
