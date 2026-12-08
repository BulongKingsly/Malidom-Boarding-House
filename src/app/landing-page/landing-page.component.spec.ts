import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { LandingPageComponent } from './landing-page.component';
import { Room, TenantService } from '../tenant-management/tenant.service';

describe('LandingPageComponent', () => {
  it('shows only vacant rooms and their public details', async () => {
    const rooms: Room[] = [
      {
        number: 101,
        status: 'vacant',
        roomType: 'Single',
        maxOccupancyCapacity: 1,
        monthlyRent: 1200,
        description: 'Quiet room near the garden.'
      },
      {
        number: 102,
        status: 'occupied',
        roomType: 'Shared',
        monthlyRent: 2100
      }
    ];

    await TestBed.configureTestingModule({
      imports: [LandingPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: TenantService,
          useValue: {
            rooms$: of(rooms),
            getCalculatedRent: () => 1200,
            getRoomCapacity: (room: Room) => room.roomType === 'Single' ? 1 : room.maxOccupancyCapacity ?? 4,
            isRoomAvailable: (room: Room) => room.status === 'vacant',
            isRoomUpcomingAvailable: () => false,
            isRoomBookableOrUpcoming: (room: Room) => room.status === 'vacant',
            calculateRoomChargeShare: (_room: Room, amount: number) => amount
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(LandingPageComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('.room-card').length).toBe(1);
    expect(page.querySelector('.room-card')?.textContent).toContain('ROOM 101');
    expect(page.querySelector('.room-card')?.textContent).toContain('Quiet room near the garden.');
    expect(page.querySelector('.room-card')?.textContent).not.toContain('ROOM 102');
    expect(page.querySelector<HTMLAnchorElement>('.secondary-link')?.getAttribute('href'))
      .toBe('/terms-and-conditions');
    expect(page.querySelector<HTMLAnchorElement>('.apply-link')?.getAttribute('href'))
      .toBe('/terms-and-conditions?room=101');
  });

  it('opens a navigable gallery for rooms with multiple photos', async () => {
    const rooms: Room[] = [{
      number: 103,
      status: 'vacant',
      roomType: 'Single',
      imageUrls: ['room-front.jpg', 'room-inside.jpg']
    }];

    await TestBed.configureTestingModule({
      imports: [LandingPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: TenantService,
          useValue: {
            rooms$: of(rooms),
            getCalculatedRent: () => 1200,
            getRoomCapacity: (room: Room) => room.roomType === 'Single' ? 1 : room.maxOccupancyCapacity ?? 4,
            isRoomAvailable: (room: Room) => room.status === 'vacant',
            isRoomUpcomingAvailable: () => false,
            isRoomBookableOrUpcoming: (room: Room) => room.status === 'vacant',
            calculateRoomChargeShare: (_room: Room, amount: number) => amount
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(LandingPageComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    page.querySelector<HTMLButtonElement>('.room-gallery-open')?.click();
    fixture.detectChanges();

    let viewer = page.querySelector<HTMLElement>('.photo-viewer');
    expect(viewer).not.toBeNull();
    expect(viewer?.querySelector('.photo-viewer-stage img')?.getAttribute('src')).toBe('room-front.jpg');
    expect(viewer?.textContent).toContain('Photo 1 of 2');

    viewer?.querySelector<HTMLButtonElement>('.photo-viewer-nav.next')?.click();
    fixture.detectChanges();
    viewer = page.querySelector<HTMLElement>('.photo-viewer');
    expect(viewer?.querySelector('.photo-viewer-stage img')?.getAttribute('src')).toBe('room-inside.jpg');
    expect(viewer?.textContent).toContain('Photo 2 of 2');

    viewer?.querySelector<HTMLButtonElement>('.photo-viewer-close')?.click();
    fixture.detectChanges();
    expect(page.querySelector('.photo-viewer')).toBeNull();
  });

  it('displays photo labels on room cards, thumbnails, and inside the photo viewer', async () => {
    const rooms: Room[] = [{
      number: 204,
      status: 'vacant',
      roomType: 'Suite',
      imageUrls: ['living.jpg', 'bedroom.jpg', 'bath.jpg'],
      imageLabels: ['Living Room', 'Bedroom', 'Bathroom / CR']
    }];

    await TestBed.configureTestingModule({
      imports: [LandingPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: TenantService,
          useValue: {
            rooms$: of(rooms),
            getCalculatedRent: () => 3200,
            getRoomCapacity: () => 4,
            isRoomAvailable: () => true,
            isRoomUpcomingAvailable: () => false,
            isRoomBookableOrUpcoming: () => true,
            calculateRoomChargeShare: (_room: Room, amount: number) => amount
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(LandingPageComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.room-cover-label')?.textContent?.trim()).toBe('Living Room');
    const cardThumbLabels = Array.from(page.querySelectorAll('.room-card-thumb-label'))
      .map((el) => el.textContent?.trim());
    expect(cardThumbLabels).toEqual(['Bedroom', 'Bathroom / CR']);

    page.querySelector<HTMLButtonElement>('.room-gallery-open')?.click();
    fixture.detectChanges();

    let viewer = page.querySelector<HTMLElement>('.photo-viewer');
    expect(viewer?.querySelector('.photo-viewer-label-pill')?.textContent?.trim()).toBe('Living Room');
    expect(viewer?.querySelector('.photo-viewer-caption')?.textContent?.trim()).toBe('Living Room');
    expect(Array.from(viewer?.querySelectorAll('.photo-thumb-label') ?? []).map((el) => el.textContent?.trim()))
      .toEqual(['Living Room', 'Bedroom', 'Bathroom / CR']);

    viewer?.querySelector<HTMLButtonElement>('.photo-viewer-nav.next')?.click();
    fixture.detectChanges();
    viewer = page.querySelector<HTMLElement>('.photo-viewer');
    expect(viewer?.querySelector('.photo-viewer-label-pill')?.textContent?.trim()).toBe('Bedroom');
    expect(viewer?.querySelector('.photo-viewer-caption')?.textContent?.trim()).toBe('Bedroom');
  });

  it('renders benefits, privacy-safe testimonials, interactive commute tabs, and FAQ accordion', async () => {
    await TestBed.configureTestingModule({
      imports: [LandingPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: TenantService,
          useValue: {
            rooms$: of([]),
            getCalculatedRent: () => 1200,
            getRoomCapacity: () => 1,
            isRoomAvailable: () => false,
            isRoomUpcomingAvailable: () => false,
            isRoomBookableOrUpcoming: () => false,
            calculateRoomChargeShare: (_room: Room, amount: number) => amount
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(LandingPageComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.hero h1')?.textContent).toContain('campus in Baguio');
    expect(page.querySelectorAll('#why-stay-with-us article').length).toBe(4);
    expect(page.querySelectorAll('.testimonial-card').length).toBe(4);
    expect(page.querySelector('#testimonials')?.textContent).toContain('Kim R.');

    const commuteTabs = page.querySelectorAll<HTMLButtonElement>('.commute-tab');
    expect(commuteTabs.length).toBe(2);
    expect(Array.from(commuteTabs).map((tab) => tab.textContent?.trim())).toEqual(['Taxi / Grab', 'Walking']);
    expect(page.querySelector('[role="tabpanel"]')?.textContent).toContain('drop-off');
    commuteTabs[1].click();
    fixture.detectChanges();
    expect(page.querySelector('[role="tabpanel"]')?.textContent).toContain('walking mode');

    const nearbyText = page.querySelector('#location-directions')?.textContent ?? '';
    expect(nearbyText).toContain('University of Baguio');
    expect(nearbyText).toContain('0.8 km away');
    expect(nearbyText).toContain('Notre Dame de Chartres Hospital');
    expect(nearbyText).toContain('0.9 km away');
    expect(nearbyText).toContain('Public Market');
    expect(nearbyText).toContain('1.5 km away');
    expect(nearbyText).toContain('St. Vincent Ferrer Church');
    expect(nearbyText).toContain('SM City Baguio');
    expect(nearbyText).toContain('1.6 km away');

    const component = fixture.componentInstance;
    for (const group of component.nearbyPlaces) {
      for (const place of group.places) {
        expect(place.distance.trim().length).toBeGreaterThan(0);
        expect(nearbyText).toContain(place.distance);
      }
    }

    const faqTriggers = page.querySelectorAll<HTMLButtonElement>('.faq-trigger');
    expect(faqTriggers.length).toBe(5);
    expect(faqTriggers[0].getAttribute('aria-expanded')).toBe('true');
    expect(page.querySelector('#faq')?.textContent).toContain('no curfew');
    faqTriggers[3].click();
    fixture.detectChanges();
    expect(faqTriggers[3].getAttribute('aria-expanded')).toBe('true');
    expect(page.querySelector('#faq')?.textContent).toContain('GCash or Bank Transfer');

    const mapIframe = page.querySelector<HTMLIFrameElement>('#location-directions iframe');
    expect(mapIframe?.getAttribute('src')).toBe(
      'https://maps.google.com/maps?q=16.4169322%2C120.5923681&z=17&output=embed'
    );
    expect(page.querySelector('#location-directions')?.textContent).toContain('CH8R+QW8, Baguio, Benguet');
    const mapLinks = Array.from(
      page.querySelectorAll<HTMLAnchorElement>('#location-directions a[target="_blank"]')
    ).map((anchor) => anchor.getAttribute('href'));
    expect(mapLinks).toContain('https://www.google.com/maps/search/?api=1&query=16.4169322%2C120.5923681');
    expect(mapLinks).toContain('https://www.google.com/maps/dir/?api=1&destination=16.4169322%2C120.5923681');
  });

  it('posts occupied rooms with a non-renewed lease ending within 45 days with an upcoming availability note', async () => {
    const rooms: Room[] = [{
      number: 108,
      status: 'occupied',
      roomType: 'Single',
      maxOccupancyCapacity: 1,
      currentOccupants: 1,
      monthlyRent: 1500,
      upcomingAvailableDate: '2026-12-30',
      upcomingAvailableSlots: 1
    }];

    await TestBed.configureTestingModule({
      imports: [LandingPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: TenantService,
          useValue: {
            rooms$: of(rooms),
            getCalculatedRent: () => 1500,
            getRoomCapacity: () => 1,
            isRoomAvailable: () => false,
            isRoomUpcomingAvailable: (room: Room) => Boolean(room.upcomingAvailableDate),
            isRoomBookableOrUpcoming: (room: Room) => Boolean(room.upcomingAvailableDate),
            calculateRoomChargeShare: (_room: Room, amount: number) => amount
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(LandingPageComponent);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('.room-card').length).toBe(1);
    expect(page.querySelector('.upcoming-availability-tag')?.textContent).toContain('Available by Dec 30, 2026');
    expect(page.querySelector('.upcoming-room-note')?.textContent).toContain('non-renewed lease ends');
    expect(page.querySelector('.apply-link')?.textContent).toContain('Apply for upcoming room');
  });
});
