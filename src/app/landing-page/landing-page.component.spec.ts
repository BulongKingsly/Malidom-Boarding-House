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
});
