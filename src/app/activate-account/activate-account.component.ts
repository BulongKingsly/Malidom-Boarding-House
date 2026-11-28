import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

@Component({
  selector: 'app-activate-account',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './activate-account.component.html',
  styleUrls: ['./activate-account.component.css']
})
export class ActivateAccountComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);

  token = '';
  isSubmitted = false;
  message = '';
  success = false;

  activationForm = this.formBuilder.nonNullable.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required, Validators.minLength(8)]]
  });

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      this.token = params.get('token') ?? '';
    });
  }

  async onSubmit(): Promise<void> {
    this.isSubmitted = true;
    this.message = '';
    this.success = false;

    if (this.activationForm.invalid) {
      this.message = 'Please enter a valid password.';
      return;
    }

    const password = this.activationForm.getRawValue().password;
    const confirmPassword = this.activationForm.getRawValue().confirmPassword;

    if (password !== confirmPassword) {
      this.message = 'Passwords do not match.';
      return;
    }

    this.message = 'Account activation links have been replaced with Firebase password reset emails. Request a reset link from the sign-in page.';
    this.activationForm.reset();
    setTimeout(() => this.router.navigate(['/forgot-password']), 2000);
  }
}
