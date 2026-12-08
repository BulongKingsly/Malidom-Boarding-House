import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';

import {
  getRoomPhotoItems,
  Room,
  RoomPhotoItem,
  TenantService
} from '../tenant-management/tenant.service';

export type CommuteModeId = 'taxi' | 'walking';

export interface LandingBenefit {
  id: string;
  title: string;
  description: string;
}

export interface LandingTestimonial {
  initials: string;
  displayName: string;
  tenantSince: string;
  affiliation: string;
  topic: string;
  rating: number;
  quote: string;
}

export interface NearbyPlaceItem {
  name: string;
  url?: string;
  distance: string;
}

export interface NearbyPlace {
  category: string;
  places: NearbyPlaceItem[];
}

export interface CommuteOption {
  id: CommuteModeId;
  label: string;
  summary: string;
  fareEstimate: string;
  steps: string[];
  note: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

@Component({
  selector: 'app-landing-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './landing-page.component.html',
  styleUrl: './landing-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingPageComponent {
  private readonly tenantService = inject(TenantService);

  private readonly rooms = toSignal(this.tenantService.rooms$, {
    initialValue: [] as Room[]
  });

  readonly selectedGalleryRoom = signal<Room | null>(null);
  readonly selectedPhotoIndex = signal(0);
  readonly selectedCommuteMode = signal<CommuteModeId>('taxi');
  readonly selectedNearbyCategory = signal<string>('All');
  readonly selectedRoomType = signal<'All' | 'Single' | 'Shared'>('All');
  readonly openFaqIndex = signal<number | null>(0);

  // Coordinates taken from the supplied Google Maps link.
  readonly locationLabel = 'CH8R+QW8, Baguio, Benguet';

  readonly locationCoordinates = {
    latitude: 16.4169322,
    longitude: 120.5923681
  };

  readonly googleMapsUrl =
    'https://www.google.com/maps/search/?api=1&query=16.4169322%2C120.5923681';

  readonly googleMapsDirectionsUrl =
    'https://www.google.com/maps/dir/?api=1&destination=16.4169322%2C120.5923681';

  readonly galleryPhotoItems = computed<RoomPhotoItem[]>(() => {
    const room = this.selectedGalleryRoom();
    return room ? this.photoItemsForRoom(room) : [];
  });

  readonly galleryPhotos = computed(() =>
    this.galleryPhotoItems().map((item) => item.url)
  );

  readonly activeGalleryPhoto = computed<RoomPhotoItem | null>(() => {
    const items = this.galleryPhotoItems();
    return items[this.selectedPhotoIndex()] ?? null;
  });

  readonly availableRooms = computed(() =>
    this.rooms()
      .filter((room) => this.tenantService.isRoomBookableOrUpcoming(room))
      .sort((first, second) => first.number - second.number)
  );

  readonly hasMultipleRoomTypes = computed(() => {
    const types = new Set(
      this.availableRooms().map((room) => room.roomType || 'Single')
    );
    return types.size > 1;
  });

  readonly filteredAvailableRooms = computed(() => {
    const selectedType = this.selectedRoomType();
    const rooms = this.availableRooms();

    if (selectedType === 'All') {
      return rooms;
    }

    return rooms.filter((room) => (room.roomType || 'Single') === selectedType);
  });

  readonly nearbyCategoryTabs = computed(() => [
    'All',
    ...this.nearbyPlaces.map((group) => group.category)
  ]);

  readonly visibleNearbyPlaces = computed(() => {
    const selected = this.selectedNearbyCategory();

    if (selected === 'All') {
      return this.nearbyPlaces;
    }

    return this.nearbyPlaces.filter((group) => group.category === selected);
  });

  readonly activeCommuteOption = computed(
    () =>
      this.commuteOptions.find(
        (option) => option.id === this.selectedCommuteMode()
      ) ?? this.commuteOptions[0]
  );

  readonly benefits: LandingBenefit[] = [
    {
      id: 'campus',
      title: 'Plan your Baguio commute',
      description:
        'View our exact location on Google Maps and check routes to your campus, workplace, and daily essentials before booking a visit.'
    },
    {
      id: 'billing',
      title: 'Online billing & payments',
      description:
        'Track monthly rent, security deposits, and utility statements online, then submit GCash or Bank Transfer proofs for verification.'
    },
    {
      id: 'maintenance',
      title: 'Maintenance requests',
      description:
        'Report plumbing, electrical, or room concerns directly in the Tenant Portal with photos and status updates.'
    },
    {
      id: 'safe',
      title: 'Organized tenant management',
      description:
        'Access tenant onboarding, house rules, billing records, and announcements through the Tenant Portal.'
    }
  ];

  // Demo content only.
  // Clearly label these as sample testimonials in the template,
  // or replace them with approved real reviews before publishing.
  readonly testimonials: LandingTestimonial[] = [
    {
      initials: 'KR',
      displayName: 'Kim R.',
      tenantSince: 'Tenant since 2025',
      affiliation: 'Nursing student, UB',
      topic: 'Cleanliness & quiet study space',
      rating: 5,
      quote:
        'The common areas stay clean and quiet during exam weeks, making it easy to rest after long clinical shifts.'
    },
    {
      initials: 'MD',
      displayName: 'Marco D.',
      tenantSince: 'Tenant since 2024',
      affiliation: 'Engineering student, SLU',
      topic: 'Maintenance response',
      rating: 5,
      quote:
        'I filed a plumbing request with a photo in the tenant portal and maintenance checked our room the very next day.'
    },
    {
      initials: 'AT',
      displayName: 'Alyssa T.',
      tenantSince: 'Tenant since 2025',
      affiliation: 'Accountancy student, UC',
      topic: 'Easy GCash payments',
      rating: 5,
      quote:
        'Paying rent and utilities through GCash is convenient. I upload the reference number and receipt, and the balance updates once verified.'
    },
    {
      initials: 'PV',
      displayName: 'Paolo V.',
      tenantSince: 'Tenant since 2024',
      affiliation: 'Reviewee & young professional',
      topic: 'Organized management',
      rating: 5,
      quote:
        'Everything from the online application to lease reminders and announcements is clear and organized without needing to chase paperwork.'
    }
  ];

  readonly nearbyPlaces: NearbyPlace[] = [
    {
      category: 'Location',
      places: [
        {
          name: '13 Otek Street, Brgy. Rizal, Baguio, Benguet',
          distance: 'Exact destination shown on the map',
          url: 'https://www.google.com/maps/search/?api=1&query=16.4169322%2C120.5923681'
        }
      ]
    },
    {
      category: 'Schools & Universities',
      places: [
        {
          name: 'University of Baguio',
          distance: '0.8 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm&fvr=1&pvq=CgovbS8wNzZ0aDZiIhAKClVuaXZlcnNpdHkQAhgDiQG6621fAbKC4g&lqi=CgpVbml2ZXJzaXR5SMr5snNaGhAAGAAiCnVuaXZlcnNpdHkqBAgDEAAyAmVukgEScHJpdmF0ZV91bml2ZXJzaXR5mgFEQ2k5RFFVbFJRVU52WkVOb2RIbGpSamx2VDIxS1JWbHVSbTVqYWxKTVUydHJOVTlFVWxCTmJURnpZVzV2TUdKSVl4QUL6AQUIowsQQQ&vet=10CAAQoqAOahcKEwj43fnC_7SYAxUAAAAAHQAAAAAQGw..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a15d8cb0dc9b:0xe282b2015f6debba'
        },
        {
          name: 'Saint Louis University',
          distance: '0.9 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm&fvr=1&pvq=CgkvbS8wY2ZjeHkiEAoKVW5pdmVyc2l0eRACGAOJAYvyK1Tw0a8k&lqi=CgpVbml2ZXJzaXR5SJ3f2gVaGhAAGAAiCnVuaXZlcnNpdHkqBAgDEAAyAmVukgEScHJpdmF0ZV91bml2ZXJzaXR5mgEkQ2hkRFNVaE5NRzluUzBWSlEwRm5TVU5vTlRSeVJ6UkJSUkFC-gEECAAQLw&vet=10CAAQoqAOahcKEwj43fnC_7SYAxUAAAAAHQAAAAAQJA..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a15e1be6bbbb:0x24afd1f0542bf28b'
        },
        {
          name: 'University of Cordillera',
          distance: '1.5 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm&fvr=1&pvq=CgovbS8wMnFicjI1IhAKClVuaXZlcnNpdHkQAhgDiQFXQcg_1MSa_g&lqi=CgpVbml2ZXJzaXR5SMW4lStaGhAAGAAiCnVuaXZlcnNpdHkqBAgDEAAyAmVukgEKdW5pdmVyc2l0eZoBI0NoWkRTVWhOTUc5blMwVlBaVWwxTFVObWRFbEhNVkpCRUFF-gEECAAQLA&vet=10CAAQoqAOahcKEwj43fnC_7SYAxUAAAAAHQAAAAAQDw..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a1426d6ff0fd:0xfe9ac4d43fc84157'
        }
      ]
    },
    {
      category: 'Hospitals',
      places: [
        {
          name: 'Notre Dame de Chartres Hospital',
          distance: '0.9 km away',
          url: 'https://maps.google.com/maps?udm&fvr=1&pvq=CgsvZy8xdHMzaHIzNSIPCglIb3NwaXRhbHMQAhgDiQEyoVLkFCKfTg&lqi=ChNIb3NwaXRhbHMgaW4gYmFndWlvSOW434HngICACFolEAAYABgCIhNob3NwaXRhbHMgaW4gYmFndWlvKgQIAxAAMgJlbpIBCGhvc3BpdGFsmgEjQ2haRFNVaE5NRzluUzBWSlEwRm5TVVF4TVV4eFlVeFJFQUX6AQQIABA9&vet=10CAAQoqAOahcKEwjYiaav_rSYAxUAAAAAHQAAAAAQMA..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a15d2384bbd5:0x4e9f2214e452a132'
        },
        {
          name: 'Saint Louis University Sacred Heart Medical Center',
          distance: '1.4 km away',
          url: 'https://maps.google.com/maps?udm&fvr=1&pvq=CgwvZy8xMnE0c3NyZjkiDwoJSG9zcGl0YWxzEAIYA4kBF2Fn3B2Z0Ic&lqi=ChNIb3NwaXRhbHMgaW4gYmFndWlvSKm7sczYgoCACFojEAAYAiITaG9zcGl0YWxzIGluIGJhZ3VpbyoECAMQADICZW6SARN1bml2ZXJzaXR5X2hvc3BpdGFsmgEjQ2haRFNVaE5NRzluUzBWSlEwRm5TVVJDZDNZM1pGVm5FQUX6AQQIABAq&vet=10CAAQoqAOahcKEwjYiaav_rSYAxUAAAAAHQAAAAAQJg..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a15dfaa9cccd:0x87d0991ddc676117'
        },
        {
          name: 'Baguio Medical Center',
          distance: '2.4 km away',
          url: 'https://maps.google.com/maps?udm&fvr=1&pvq=CgsvZy8xdHlrcnhmOCIPCglIb3NwaXRhbHMQAhgDiQEuPN4Lx3L6Fg&lqi=ChNIb3NwaXRhbHMgaW4gYmFndWlvSKjj79jngICACFojEAAYAiITaG9zcGl0YWxzIGluIGJhZ3VpbyoECAMQADICZW6SAQ5tZWRpY2FsX2NlbnRlcg&vet=10CAAQoqAOahcKEwjYiaav_rSYAxUAAAAAHQAAAAAQEQ..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a14006e02d19:0x16fa72c70bde3c2e'
        }
      ]
    },
    {
      category: 'Market & Groceries',
      places: [
        {
          name: 'Baguio Public Market',
          distance: '0.2 km away',
          url: 'https://maps.app.goo.gl/V7sDDn5vaHkvipm16'
        },
        {
          name: 'Puregold - Burnham Park',
          distance: '0.7 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm=local&fvr=1&pvq=Cg0vZy8xMWM1NDJfbXQ2&vet=10CAAQoqAOahcKEwiIiJyS_7SYAxUAAAAAHQAAAAAQGg..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a168a4ad1c2d:0x535397cf9275b272'
        },
        {
          name: 'Sunshine Supermart',
          distance: '0.6 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm=local&fvr=1&pvq=CgsvZy8xd2JydjlqZA&vet=10CAAQoqAOahcKEwiIiJyS_7SYAxUAAAAAHQAAAAAQOA..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a167d27cdf7d:0xb8b797adb067a233'
        },
        {
          name: 'Savemore Market Cedar Peak, Baguio',
          distance: '1.2 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm=local&fvr=1&pvq=Cg0vZy8xMWNsenFnZnc0&vet=10CAAQoqAOahcKEwiIiJyS_7SYAxUAAAAAHQAAAAAQWg..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a167880b1155:0x66f31b60753c3c71'
        },
        {
          name: 'Victoria Supermart Session Rd.',
          distance: '1.3 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm=local&fvr=1&pvq=CgsvZy8xdGczMnIzNQ&vet=10CAAQoqAOahcKEwiIiJyS_7SYAxUAAAAAHQAAAAAQdQ..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a1678f3bd46d:0xc35a5159b3cb4c02'
        },
        {
          name: 'SM City Baguio',
          distance: '1.6 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm=local&fvr=1&pvq=CgovbS8wMnozZzU2&vet=10CAAQoqAOahgKEwiIiJyS_7SYAxUAAAAAHQAAAAAQkQE..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a142502e9c77:0x557fb6c39765cdd8'
        }
      ]
    },
    {
      category: 'Church / Parish',
      places: [
        {
          name: 'St. Vincent Ferrer Church',
          distance: '0.8 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm&fvr=1&pvq=Cg0vZy8xMWJ5eWN3cHR3IhUKD0NodXJjaCAvIFBhcmlzaBACGAOJAfYer2O4-Kzk&lqi=ChlDaHVyY2ggLyBQYXJpc2ggaW4gYmFndWlvSLuu99X3qoCACFotEAAQARgAGAMiF2NodXJjaCBwYXJpc2ggaW4gYmFndWlvKgYIAxAAEAEyAmVukgEPY2F0aG9saWNfY2h1cmNomgEjQ2haRFNVaE5NRzluUzBWSlEwRm5TVVJXYURoaVIwbDNFQUX6AQQIABBF&vet=10CAAQoqAOahcKEwjI3rbd_rSYAxUAAAAAHQAAAAAQHQ..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a1657ca5424b:0xe4acf8b863af1ef6'
        },
        {
          name: 'Church of Our Lady of Lourdes',
          distance: '1.1 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm=local&fvr=1&pvq=CgsvZy8xdGRjMnJneA&vet=10CAAQoqAOahcKEwjopeLm_rSYAxUAAAAAHQAAAAAQTQ..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a1693d1b683b:0xe18011c51140cfac'
        },
        {
          name: 'Katedral ng Baguio at Pandiyosesis na Dambana ng Ina ng Kalubagang-loob',
          distance: '1.1 km away',
          url: 'https://maps.google.com/maps?sca_esv=205db0ef1665bc37&udm=local&fvr=1&pvq=CgovbS8wNDE1ZG5u&vet=10CAAQoqAOahcKEwjopeLm_rSYAxUAAAAAHQAAAAAQWw..i&cs=1&um=1&ie=UTF-8&fb=1&gl=ph&sa=X&ftid=0x3391a15d384fb9c1:0x80bb1da1f22e438'
        }
      ]
    }
  ];

  readonly commuteOptions: CommuteOption[] = [
    {
      id: 'taxi',
      label: 'Taxi / Grab',
      summary: 'Use the exact map pin for your destination',
      fareEstimate: 'Check the meter or app estimate for your trip',
      steps: [
        'Open the Google Maps pin at 16.4169322, 120.5923681.',
        'Show the pin to your taxi driver, or use it to check the destination in your booking app if service is available.',
        'Coordinate with Management about the entrance and a suitable drop-off point before arrival.'
      ],
      note:
        'The fare depends on your starting point, traffic, and the transport service used.'
    },
    {
      id: 'walking',
      label: 'Walking',
      summary:
        'Check a walking route from your starting location',
      fareEstimate: 'No transport fare; walking time varies',
      steps: [
        'Open directions to 16.4169322, 120.5923681 in Google Maps.',
        'Select walking mode and enter your starting location.',
        'Review the route and coordinate with Management if the entrance is difficult to identify.'
      ],
      note:
        'Check the route conditions before setting off, and consider transport if you are carrying luggage.'
    }
  ];

  readonly faqs: FaqItem[] = [
    {
      question: 'Is there a curfew?',
      answer:
        'No. Malidom Boarding House has no curfew. Please be considerate when entering or leaving late at night and avoid disturbing other residents.'
    },
    {
      question: 'Are water and electricity included in the rent?',
      answer:
        'Base monthly rent covers room occupancy. Water, electricity, and other applicable charges are billed in the Tenant Portal according to your room setup and lease agreement. Confirm the inclusions with Management before signing.'
    },
    {
      question: 'Are visitors allowed?',
      answer:
        'Contact Management for the current visitor policy, including visiting hours, common-area access, and whether overnight guests are permitted.'
    },
    {
      question: 'How do I pay rent and bills?',
      answer:
        'Once your tenant account is active, submit GCash or Bank Transfer payment details through the Tenant Portal, including the payment date, transaction reference number, and a clear proof-of-payment photo for Management verification. In-person payments can also be recorded by Management.'
    },
    {
      question: 'How long does application review take?',
      answer:
        'Applications remain pending while Management checks room availability, capacity, and your submitted information. Review times vary. Track your application on the Application Status page or contact Management for an update. Once approved, you will receive a password setup email.'
    }
  ];

  monthlyRent(room: Room): number {
    const baseRent =
      room.monthlyRent ??
      this.tenantService.getCalculatedRent({
        roomType: room.roomType,
        roomNumber: room.number
      });

    return this.tenantService.calculateRoomChargeShare(room, baseRent, 0, 1);
  }

  roomCapacity(room: Room): number {
    return this.tenantService.getRoomCapacity(room);
  }

  remainingSlots(room: Room): number {
    return Math.max(0, this.roomCapacity(room) - (room.currentOccupants ?? 0));
  }

  isUpcomingOnly(room: Room): boolean {
    return !this.tenantService.isRoomAvailable(room) &&
      this.tenantService.isRoomUpcomingAvailable(room);
  }

  hasUpcomingOpening(room: Room): boolean {
    return this.tenantService.isRoomUpcomingAvailable(room);
  }

  upcomingSlots(room: Room): number {
    return Math.max(1, Number(room.upcomingAvailableSlots ?? 1));
  }

  rentUnitLabel(room: Room): string {
    return room.roomType === 'Shared'
      ? '/ person / month'
      : '/ room / month';
  }

  photoItemsForRoom(room: Room): RoomPhotoItem[] {
    return getRoomPhotoItems(room);
  }

  photosForRoom(room: Room): string[] {
    return this.photoItemsForRoom(room).map((item) => item.url);
  }

  openGallery(room: Room, photoIndex = 0): void {
    const photos = this.photoItemsForRoom(room);

    if (photos.length < 1) {
      return;
    }

    this.selectedGalleryRoom.set(room);
    this.selectedPhotoIndex.set(Math.min(Math.max(photoIndex, 0), photos.length - 1));
  }

  closeGallery(): void {
    this.selectedGalleryRoom.set(null);
    this.selectedPhotoIndex.set(0);
  }

  showPreviousPhoto(): void {
    const photoCount = this.galleryPhotos().length;

    if (photoCount) {
      this.selectedPhotoIndex.update(
        (index) => (index - 1 + photoCount) % photoCount
      );
    }
  }

  showNextPhoto(): void {
    const photoCount = this.galleryPhotos().length;

    if (photoCount) {
      this.selectedPhotoIndex.update(
        (index) => (index + 1) % photoCount
      );
    }
  }

  selectPhoto(index: number): void {
    this.selectedPhotoIndex.set(index);
  }

  selectCommuteMode(mode: CommuteModeId): void {
    this.selectedCommuteMode.set(mode);
  }

  selectNearbyCategory(category: string): void {
    this.selectedNearbyCategory.set(category);
  }

  selectRoomType(roomType: 'All' | 'Single' | 'Shared'): void {
    this.selectedRoomType.set(roomType);
  }

  toggleFaq(index: number): void {
    this.openFaqIndex.update(
      (current) => (current === index ? null : index)
    );
  }

  starRange(rating: number): number[] {
    return Array.from(
      { length: Math.max(0, Math.min(5, rating)) },
      (_, index) => index
    );
  }
}
