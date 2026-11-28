import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { AuthService, TenantApplicationStatus } from '../auth.service';

@Component({
  selector: 'app-application-status',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './application-status.component.html',
  styleUrls: ['./application-status.component.css']
})
export class ApplicationStatusComponent {
  private readonly authService = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);

  status: TenantApplicationStatus | null = null;
  checked = false;
  checking = false;
  errorMessage = '';

  statusForm = this.formBuilder.nonNullable.group({
    email: [this.route.snapshot.queryParamMap.get('email') ?? '', [Validators.required, Validators.email]]
  });

  async checkStatus(): Promise<void> {
    if (this.checking) {
      return;
    }
    this.checked = true;
    this.errorMessage = '';
    this.status = null;

    if (this.statusForm.invalid) {
      this.errorMessage = 'Enter the email address used for your application.';
      return;
    }

    this.checking = true;
    let result: TenantApplicationStatus | null;
    try {
      const form = this.statusForm.getRawValue();
      result = await this.authService.checkApplicationStatus(form.email);
    } catch (error) {
      console.error('Application status lookup failed:', error);
      this.errorMessage = 'Unable to check status right now. Please try again later.';
      return;
    } finally {
      this.checking = false;
    }
    if (!result) {
      this.errorMessage = 'No application was found for that email address.';
      return;
    }

    this.status = result;
  }
}
