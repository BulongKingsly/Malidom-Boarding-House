import { Component, OnDestroy } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './forgot-password.html',
  styleUrls: ['./forgot-password.css']
})
export class ForgotPassword implements OnDestroy {
  forgotEmail = '';
  otpCode = '';
  step: 'request' | 'verify' | 'sent' = 'request';
  maskedPhone = '';
  message = '';
  error = false;
  sending = false;
  resendCooldownSeconds = 0;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly router: Router,
    private readonly authService: AuthService
  ) {}

  ngOnDestroy(): void {
    this.clearCooldownTimer();
  }

  async sendPasswordReset(): Promise<void> {
    if (this.sending) {
      return;
    }
    this.message = '';
    this.error = false;
    const email = this.forgotEmail.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.error = true;
      this.message = 'Enter a valid email address for your account.';
      return;
    }

    this.sending = true;
    try {
      const otpResponse = await this.authService.requestPasswordResetOtp(email);
      if (otpResponse.fallbackEmailOnly) {
        await this.authService.sendPasswordReset(email);
        this.step = 'sent';
        this.message = `${otpResponse.message} Check your email inbox for the reset link.`;
        return;
      }

      this.maskedPhone = otpResponse.maskedPhone;
      this.otpCode = '';
      this.step = 'verify';
      this.message = otpResponse.message;
      this.startResendCooldown(60);
    } catch (error) {
      console.error('Password reset OTP request failed:', error);
      this.error = true;
      this.message = error instanceof Error && error.message
        ? error.message
        : 'Unable to send the verification code right now. Please try again.';
    } finally {
      this.sending = false;
    }
  }

  async verifyCodeAndSendReset(): Promise<void> {
    if (this.sending) {
      return;
    }
    this.message = '';
    this.error = false;
    const email = this.forgotEmail.trim().toLowerCase();
    const digits = this.otpCode.replace(/\D/g, '').trim();
    if (!/^\d{6}$/.test(digits)) {
      this.error = true;
      this.message = 'Enter the 6-digit verification code sent to your mobile number.';
      return;
    }

    this.sending = true;
    try {
      const result = await this.authService.verifyPasswordResetOtp(email, digits);
      if (!result.verified) {
        this.error = true;
        this.message = 'Verification failed. Please check the code and try again.';
        return;
      }

      await this.authService.sendPasswordReset(email);
      this.clearCooldownTimer();
      this.step = 'sent';
      this.message = `SMS verification complete! A secure password reset link has been sent to ${email}. Check your inbox to set your new password.`;
    } catch (error) {
      console.error('Password reset OTP verification failed:', error);
      this.error = true;
      this.message = error instanceof Error && error.message
        ? error.message
        : 'Unable to verify the code right now. Please try again.';
    } finally {
      this.sending = false;
    }
  }

  async resendCode(): Promise<void> {
    if (this.sending || this.resendCooldownSeconds > 0) {
      return;
    }
    await this.sendPasswordReset();
  }

  resetToEmailStep(): void {
    this.clearCooldownTimer();
    this.step = 'request';
    this.otpCode = '';
    this.maskedPhone = '';
    this.message = '';
    this.error = false;
  }

  limitOtpInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/\D/g, '').slice(0, 6);
    if (input.value !== digitsOnly) {
      input.value = digitsOnly;
    }
    this.otpCode = digitsOnly;
  }

  private startResendCooldown(seconds: number): void {
    this.clearCooldownTimer();
    this.resendCooldownSeconds = seconds;
    this.cooldownTimer = setInterval(() => {
      if (this.resendCooldownSeconds <= 1) {
        this.clearCooldownTimer();
      } else {
        this.resendCooldownSeconds -= 1;
      }
    }, 1000);
  }

  private clearCooldownTimer(): void {
    if (this.cooldownTimer !== null) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
    this.resendCooldownSeconds = 0;
  }
}
