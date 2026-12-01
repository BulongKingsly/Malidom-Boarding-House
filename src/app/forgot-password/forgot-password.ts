import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './forgot-password.html',
  styleUrls: ['./forgot-password.css']
})
export class ForgotPassword {
  forgotEmail: string = '';
  message = '';
  error = false;
  sending = false;

  constructor(
    private readonly router: Router,
    private readonly authService: AuthService
  ) {}

  async sendPasswordReset(): Promise<void> {
    this.message = '';
    this.error = false;
    if (!this.forgotEmail.trim()) {
      this.error = true;
      this.message = 'Enter the email address for your account.';
      return;
    }

    this.sending = true;
    try {
      await this.authService.sendPasswordReset(this.forgotEmail);
      this.message = 'If an account exists for that email, Firebase has sent a password reset link.';
    } catch (error) {
      console.error('Password reset request failed:', error);
      this.error = true;
      this.message = 'Unable to send the password reset email. Check the address and try again.';
    } finally {
      this.sending = false;
    }
  }
}