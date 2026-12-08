import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TenantApplicationComponent } from './tenant-application.component';
import { TenantService } from '../tenant-management/tenant.service';
import { AuthService } from '../auth.service';
import { Router } from '@angular/router';

describe('TenantApplicationComponent', () => {
  let fixture: ComponentFixture<TenantApplicationComponent>;
  let component: TenantApplicationComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TenantApplicationComponent],
      providers: [provideRouter([]), TenantService, AuthService]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantApplicationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should expose the selected room details when the applicant chooses a preferred room', () => {
    const room = {
      number: 203,
      status: 'vacant' as const,
      roomType: 'Shared' as const,
      maxOccupancyCapacity: 4,
      currentOccupants: 0
    };

    component.selectRoom(room);

    expect(component.applicationForm.get('preferredRoom')?.value).toBe('Room 203');
    expect(component.selectedRoomDetails).toEqual(room);
    expect(component.showRoomPicker).toBeFalse();
  });

  it('accepts exactly 11 digits and limits typed or pasted input to 11 digits', () => {
    const page = fixture.nativeElement as HTMLElement;
    const input = page.querySelector<HTMLInputElement>('#phone')!;

    input.value = '091234567891234';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(input.value).toBe('09123456789');
    expect(component.applicationForm.controls.phone.value).toBe('09123456789');
    expect(component.applicationForm.controls.phone.valid).toBeTrue();

    input.value = '0912345678';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.applicationForm.controls.phone.invalid).toBeTrue();
    expect(component.applicationForm.controls.phone.hasError('pattern')).toBeTrue();
  });

  it('should submit the application once and return to login', async () => {
    const authService = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    const tenantService = TestBed.inject(TenantService);
    spyOn(tenantService, 'saveRoomToFirestore').and.resolveTo(true);
    await tenantService.addRoom({
      number: 203,
      roomType: 'Shared',
      maxOccupancyCapacity: 4,
      monthlyRent: 4200,
      securityDepositAmount: 3000
    });
    spyOn(authService, 'submitTenantApplication').and.resolveTo({
      success: true,
      message: 'Application submitted.'
    });
    const navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    component.applicationForm.setValue({
      fullname: 'Juan Dela Cruz',
      email: 'juan@example.com',
      phone: '09123456789',
      preferredRoom: 'Room 203',
      numberOfOccupants: 1,
      desiredMoveInDate: '2026-11-01',
      notes: '',
      smsConsent: true
    });
    component.emergencyContactForm.setValue({
      emergencyContactName: 'Elena Dela Cruz',
      emergencyContactRelationship: 'Mother',
      emergencyContactPhone: '09171234567',
      homeAddress: ''
    });
    fixture.detectChanges();

    const submitButton: HTMLButtonElement = fixture.nativeElement.querySelector('button[type="submit"]');
    submitButton.click();
    await fixture.whenStable();

    expect(authService.submitTenantApplication).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledOnceWith(['/login'], jasmine.objectContaining({
      state: jasmine.objectContaining({
        applicationEmail: 'juan@example.com'
      })
    }));
  });

  it('previews room details with photo labels in place and switches rooms without losing form progress', async () => {
    const tenantService = TestBed.inject(TenantService);
    spyOn(tenantService, 'saveRoomToFirestore').and.resolveTo(true);
    await tenantService.addRoom({
      number: 201,
      roomType: 'Shared',
      maxOccupancyCapacity: 4,
      monthlyRent: 2200,
      securityDepositAmount: 2200,
      description: 'Second floor shared room.'
    });
    await tenantService.addRoom({
      number: 202,
      roomType: 'Suite',
      maxOccupancyCapacity: 2,
      monthlyRent: 4500,
      securityDepositAmount: 4500,
      imageUrls: ['living.jpg', 'bed.jpg'],
      imageLabels: ['Living Room', 'Bedroom'],
      description: 'Spacious suite with private living area.'
    });

    component.applicationForm.patchValue({
      fullname: 'Maria Santos',
      email: 'maria@example.com',
      phone: '09171234567',
      preferredRoom: 'Room 201',
      notes: 'Prefer morning move-in'
    });
    component.showRoomPicker = true;
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    const room202DetailsBtn = page.querySelector<HTMLButtonElement>('button[aria-label="View details for Room 202"]');
    expect(room202DetailsBtn).not.toBeNull();
    room202DetailsBtn!.click();
    fixture.detectChanges();

    const modal = page.querySelector('.room-modal-card');
    expect(modal).not.toBeNull();
    expect(modal?.textContent).toContain('Room 202');
    expect(modal?.textContent).toContain('Spacious suite with private living area.');
    expect(modal?.querySelector('.room-modal-photo-label')?.textContent?.trim()).toBe('Living Room');

    modal?.querySelector<HTMLButtonElement>('.room-modal-nav.next')?.click();
    fixture.detectChanges();
    expect(page.querySelector('.room-modal-photo-label')?.textContent?.trim()).toBe('Bedroom');

    page.querySelector<HTMLButtonElement>('.modal-select-btn')?.click();
    fixture.detectChanges();

    expect(component.previewedRoom).toBeNull();
    expect(component.applicationForm.controls.preferredRoom.value).toBe('Room 202');
    expect(component.applicationForm.controls.fullname.value).toBe('Maria Santos');
    expect(component.applicationForm.controls.email.value).toBe('maria@example.com');
    expect(component.applicationForm.controls.notes.value).toBe('Prefer morning move-in');
  });

  it('enforces move-in date on or after upcoming availability date for non-renewed occupied rooms', async () => {
    const authService = TestBed.inject(AuthService);
    const tenantService = TestBed.inject(TenantService);
    const submitSpy = spyOn(authService, 'submitTenantApplication').and.resolveTo({
      success: true,
      message: 'Application submitted.'
    });
    const today = new Date();
    const formatDate = (offset: number): string => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const upcomingDate = formatDate(25);
    const tooEarlyDate = formatDate(10);

    (tenantService as unknown as { roomsSubject: { next: (rooms: unknown[]) => void } }).roomsSubject.next([{
      number: 109,
      status: 'occupied',
      roomType: 'Single',
      maxOccupancyCapacity: 1,
      currentOccupants: 1,
      monthlyRent: 1800,
      securityDepositAmount: 1800,
      upcomingAvailableDate: upcomingDate,
      upcomingAvailableSlots: 1
    }]);
    fixture.detectChanges();

    expect(component.availableRooms.map((r) => r.number)).toEqual([109]);

    component.applicationForm.setValue({
      fullname: 'Alex Reyes',
      email: 'alex@example.com',
      phone: '09181234567',
      preferredRoom: 'Room 109',
      numberOfOccupants: 1,
      desiredMoveInDate: tooEarlyDate,
      notes: '',
      smsConsent: false
    });
    component.emergencyContactForm.setValue({
      emergencyContactName: 'Roberto Reyes',
      emergencyContactRelationship: 'Father',
      emergencyContactPhone: '09189998888',
      homeAddress: ''
    });
    await component.onSubmit();

    expect(submitSpy).not.toHaveBeenCalled();
    expect(component.submitMessage).toContain(`available starting ${upcomingDate}`);

    component.applicationForm.controls.desiredMoveInDate.setValue(upcomingDate);
    await component.onSubmit();

    expect(submitSpy).toHaveBeenCalledTimes(1);
  });

  it('requires emergency contact name, relationship, and 11-digit contact number while keeping address optional', async () => {
    const authService = TestBed.inject(AuthService);
    const tenantService = TestBed.inject(TenantService);
    spyOn(tenantService, 'saveRoomToFirestore').and.resolveTo(true);
    await tenantService.addRoom({
      number: 206,
      roomType: 'Single',
      maxOccupancyCapacity: 1,
      monthlyRent: 1500
    });
    const submitSpy = spyOn(authService, 'submitTenantApplication').and.resolveTo({
      success: true,
      message: 'Application submitted.'
    });

    component.applicationForm.setValue({
      fullname: 'Liza Cruz',
      email: 'liza@example.com',
      phone: '09171234567',
      preferredRoom: 'Room 206',
      numberOfOccupants: 1,
      desiredMoveInDate: '2026-12-20',
      notes: '',
      smsConsent: false
    });
    await component.onSubmit();

    expect(submitSpy).not.toHaveBeenCalled();
    expect(component.submitMessage).toContain('emergency contact');

    component.emergencyContactForm.setValue({
      emergencyContactName: 'Rosa Cruz',
      emergencyContactRelationship: 'Guardian',
      emergencyContactPhone: '09178889999',
      homeAddress: ''
    });
    await component.onSubmit();

    expect(submitSpy).toHaveBeenCalledTimes(1);
  });

  it('switches to room visitation mode on the application page and submits a room visit request', async () => {
    const authService = TestBed.inject(AuthService);
    const tenantService = TestBed.inject(TenantService);
    spyOn(tenantService, 'saveRoomToFirestore').and.resolveTo(true);
    await tenantService.addRoom({
      number: 205,
      roomType: 'Shared',
      maxOccupancyCapacity: 4,
      monthlyRent: 2500,
      securityDepositAmount: 2500
    });
    const visitSpy = spyOn(authService, 'submitRoomVisitation').and.resolveTo({
      success: true,
      message: 'Your room visitation request has been submitted!'
    });
    const appSpy = spyOn(authService, 'submitTenantApplication');

    component.setRequestMode('visitation');
    fixture.detectChanges();

    component.applicationForm.patchValue({
      fullname: 'Carlo Mendoza',
      email: 'carlo@example.com',
      phone: '09171112222',
      preferredRoom: 'Room 205',
      notes: 'Visiting with parents',
      smsConsent: true
    });
    component.visitationScheduleForm.setValue({
      preferredVisitDate: '2099-01-15',
      preferredVisitTime: 'Morning (9:00 AM - 12:00 PM)'
    });

    await component.onSubmit();

    expect(appSpy).not.toHaveBeenCalled();
    expect(visitSpy).toHaveBeenCalledOnceWith({
      fullname: 'Carlo Mendoza',
      email: 'carlo@example.com',
      phone: '09171112222',
      preferredRoom: 'Room 205',
      preferredVisitDate: '2099-01-15',
      preferredVisitTime: 'Morning (9:00 AM - 12:00 PM)',
      notes: 'Visiting with parents',
      smsConsent: true
    });
    expect(component.submitSucceeded).toBeTrue();
  });
});
