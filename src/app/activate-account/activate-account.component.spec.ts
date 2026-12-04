import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AuthService } from '../auth.service';
import { ActivateAccountComponent } from './activate-account.component';

describe('ActivateAccountComponent', () => {
  let fixture: ComponentFixture<ActivateAccountComponent>;
  let component: ActivateAccountComponent;
  let queryParamMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let authService: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    queryParamMap$ = new BehaviorSubject(
      convertToParamMap({ mode: 'resetPassword', oobCode: 'valid-code-123' })
    );
    authService = jasmine.createSpyObj<AuthService>('AuthService', [
      'verifyPasswordResetCode',
      'confirmPasswordReset'
    ]);
    authService.verifyPasswordResetCode.and.resolveTo('tenant@example.com');
    authService.confirmPasswordReset.and.resolveTo();

    await TestBed.configureTestingModule({
      imports: [ActivateAccountComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParamMap$.asObservable() } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ActivateAccountComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('verifies the Firebase reset link and enforces all password constraints before submitting', async () => {
    expect(authService.verifyPasswordResetCode).toHaveBeenCalledWith('valid-code-123');
    expect(component.verifiedEmail).toBe('tenant@example.com');
    expect(component.linkValid).toBeTrue();

    // Weak password is blocked
    component.activationForm.setValue({
      password: 'password123',
      confirmPassword: 'password123'
    });
    expect(component.canSubmit).toBeFalse();

    // Mismatched confirm password is blocked
    component.activationForm.setValue({
      password: 'StrongPass1!',
      confirmPassword: 'StrongPass2!'
    });
    expect(component.showMismatchHint).toBeTrue();
    expect(component.canSubmit).toBeFalse();

    // Compliant matching password submits via Firebase confirmPasswordReset
    component.activationForm.setValue({
      password: 'StrongPass1!',
      confirmPassword: 'StrongPass1!'
    });
    expect(component.canSubmit).toBeTrue();

    await component.onSubmit();
    fixture.detectChanges();

    expect(authService.confirmPasswordReset).toHaveBeenCalledWith('valid-code-123', 'StrongPass1!');
    expect(component.success).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Continue to Sign In');
  });

  it('shows a helpful recovery link when the reset code is missing or expired', async () => {
    authService.verifyPasswordResetCode.and.rejectWith({ code: 'auth/expired-action-code' });
    queryParamMap$.next(convertToParamMap({ mode: 'resetPassword', oobCode: 'expired-code' }));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.linkValid).toBeFalse();
    expect(component.message).toContain('expired');
    expect(fixture.nativeElement.textContent).toContain('Request a new password link');
  });
});
