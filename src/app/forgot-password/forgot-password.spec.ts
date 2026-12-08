import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../auth.service';
import { ForgotPassword } from './forgot-password';

describe('ForgotPassword', () => {
  let component: ForgotPassword;
  let fixture: ComponentFixture<ForgotPassword>;
  let authService: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForgotPassword],
      providers: [provideRouter([]), AuthService]
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPassword);
    component = fixture.componentInstance;
    authService = TestBed.inject(AuthService);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('requires SMS OTP verification before sending the password reset email', async () => {
    const requestOtpSpy = spyOn(authService, 'requestPasswordResetOtp').and.resolveTo({
      requiresOtp: true,
      fallbackEmailOnly: false,
      maskedPhone: '09*******26',
      expiresInMinutes: 5,
      message: 'A 6-digit verification code was sent to 09*******26.'
    });
    const verifyOtpSpy = spyOn(authService, 'verifyPasswordResetOtp').and.resolveTo({ verified: true });
    const sendResetSpy = spyOn(authService, 'sendPasswordReset').and.resolveTo();

    component.forgotEmail = 'tenant@example.com';
    await component.sendPasswordReset();

    expect(requestOtpSpy).toHaveBeenCalledOnceWith('tenant@example.com');
    expect(sendResetSpy).not.toHaveBeenCalled();
    expect(component.step).toBe('verify');
    expect(component.maskedPhone).toBe('09*******26');

    component.otpCode = '482910';
    await component.verifyCodeAndSendReset();

    expect(verifyOtpSpy).toHaveBeenCalledOnceWith('tenant@example.com', '482910');
    expect(sendResetSpy).toHaveBeenCalledOnceWith('tenant@example.com');
    expect(component.step).toBe('sent');
    expect(component.error).toBeFalse();
  });

  it('falls back to email reset when no SMS mobile number is registered on the account', async () => {
    spyOn(authService, 'requestPasswordResetOtp').and.resolveTo({
      requiresOtp: false,
      fallbackEmailOnly: true,
      maskedPhone: '',
      expiresInMinutes: 0,
      message: 'No mobile number is registered on this account for SMS verification.'
    });
    const sendResetSpy = spyOn(authService, 'sendPasswordReset').and.resolveTo();

    component.forgotEmail = 'admin@example.com';
    await component.sendPasswordReset();

    expect(sendResetSpy).toHaveBeenCalledOnceWith('admin@example.com');
    expect(component.step).toBe('sent');
  });
});
