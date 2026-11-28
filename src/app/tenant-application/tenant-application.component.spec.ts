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
});
