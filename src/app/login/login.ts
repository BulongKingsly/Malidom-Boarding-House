import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class Login implements OnInit {
  email = '';
  password = '';
  showPassword = false;
  rememberMe = false;
  loginError = false;
  loginMessage = '';
  isSubmitting = false;
  applicationEmail = '';
  applicationSubmitted = false;

  private readonly authService = inject(AuthService);

  constructor(private router: Router) {}

  ngOnInit(): void {
    const navigationState = (window.history.state ?? {}) as {
      applicationEmail?: string;
    };
    this.applicationEmail = navigationState.applicationEmail ?? '';
    this.applicationSubmitted = Boolean(this.applicationEmail);
    const rememberedEmail = localStorage.getItem('mbhms_remembered_email');
    if (rememberedEmail) {
      this.email = rememberedEmail;
      this.rememberMe = true;
    }
    if (this.applicationEmail) {
      this.email = this.applicationEmail;
    }

  }

  async onLogin(): Promise<void> {
    if (this.isSubmitting) {
      return;
    }
    if (!this.email || !this.password) {
      this.loginError = true;
      this.loginMessage = 'Please enter both email and password.';
      return;
    }

    this.isSubmitting = true;
    try {
      const result = await this.authService.login(this.email, this.password);
      if (!result.success) {
        this.loginError = true;
        this.loginMessage = result.message;
        return;
      }

      if (this.rememberMe) {
        localStorage.setItem('mbhms_remembered_email', this.email.trim().toLowerCase());
      } else {
        localStorage.removeItem('mbhms_remembered_email');
      }

      this.loginError = false;
      this.router.navigate([result.redirect ?? '/login']);
    } finally {
      this.isSubmitting = false;
    }
  }
}
