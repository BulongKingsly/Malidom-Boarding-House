import { Component, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../auth.service';
import {
  evaluatePasswordRequirements,
  isPasswordCompliant,
  PasswordRequirementCheck,
  passwordPolicyValidator
} from '../password-policy';

@Component({
  selector: 'app-activate-account',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './activate-account.component.html',
  styleUrls: ['./activate-account.component.css']
})
export class ActivateAccountComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  oobCode = '';
  verifiedEmail = '';
  verifying = true;
  linkValid = false;
  submitting = false;
  showPassword = false;
  showConfirmPassword = false;
  message = '';
  success = false;

  activationForm = this.formBuilder.nonNullable.group({
    password: ['', [Validators.required, passwordPolicyValidator()]],
    confirmPassword: ['', [Validators.required]]
  });

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const mode = params.get('mode') ?? '';
        const code = (params.get('oobCode') ?? '').trim();
        void this.verifyLink(mode, code);
      });
  }

  get passwordValue(): string {
    return this.activationForm.controls.password.value;
  }

  get confirmPasswordValue(): string {
    return this.activationForm.controls.confirmPassword.value;
  }

  get passwordRequirements(): PasswordRequirementCheck[] {
    return evaluatePasswordRequirements(this.passwordValue);
  }

  get passwordsMatch(): boolean {
    return Boolean(this.passwordValue) && this.passwordValue === this.confirmPasswordValue;
  }

  get showMismatchHint(): boolean {
    return Boolean(this.confirmPasswordValue) && !this.passwordsMatch;
  }

  get canSubmit(): boolean {
    return this.linkValid &&
      !this.verifying &&
      !this.submitting &&
      !this.success &&
      isPasswordCompliant(this.passwordValue) &&
      this.passwordsMatch;
  }

  private async verifyLink(mode: string, code: string): Promise<void> {
    this.oobCode = code;
    this.verifiedEmail = '';
    this.linkValid = false;
    this.success = false;
    this.message = '';

    if (!code || (mode && mode !== 'resetPassword')) {
      this.verifying = false;
      this.message = 'This password setup link is missing or invalid. Request a fresh link from the Forgot Password page.';
      return;
    }

    this.verifying = true;
    try {
      this.verifiedEmail = await this.authService.verifyPasswordResetCode(code);
      this.linkValid = true;
    } catch (error) {
      console.error('Password reset code verification failed:', error);
      this.linkValid = false;
      this.message = 'This password setup link is invalid or has expired. Please request a new link.';
    } finally {
      this.verifying = false;
    }
  }

  async onSubmit(): Promise<void> {
    if (!this.linkValid || !this.oobCode || this.submitting || this.success) {
      return;
    }

    this.message = '';
    const password = this.passwordValue;
    const confirmPassword = this.confirmPasswordValue;

    if (!isPasswordCompliant(password)) {
      this.message = 'Please make sure your password meets all listed requirements.';
      return;
    }

    if (password !== confirmPassword) {
      this.message = 'Passwords do not match.';
      return;
    }

    this.submitting = true;
    try {
      await this.authService.confirmPasswordReset(this.oobCode, password);
      this.success = true;
      this.message = 'Your password has been saved! You can now sign in with your new password.';
      this.activationForm.reset();
    } catch (error) {
      console.error('Password reset confirmation failed:', error);
      this.message = this.mapResetError(error);
    } finally {
      this.submitting = false;
    }
  }

  private mapResetError(error: unknown): string {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
    if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') {
      this.linkValid = false;
      return 'This password setup link has expired or was already used. Please request a new link.';
    }
    if (code === 'auth/weak-password' || code === 'auth/password-does-not-meet-requirements') {
      return 'Your password does not meet the security requirements. Please check all criteria below.';
    }
    return 'Unable to save your new password. Please request a new link and try again.';
  }
}
