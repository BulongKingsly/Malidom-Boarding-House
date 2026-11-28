import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';
import { AuthService, TenantApplication } from '../auth.service';

@Component({
  selector: 'app-admin-applications',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-applications.component.html',
  styleUrls: ['./admin-applications.component.css']
})
export class AdminApplicationsComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  applications: TenantApplication[] = [];
  statusMessage = '';
  statusIsError = false;
  selectedApplication: TenantApplication | null = null;
  processingApplicationId: string | null = null;

  ngOnInit(): void {
    this.authService.applications$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((applications) => {
        this.applications = applications;
        if (this.selectedApplication) {
          this.selectedApplication = applications.find(
            (application) => application.id === this.selectedApplication?.id
          ) ?? null;
        }
      });
  }

  loadApplications(): void {
    this.applications = this.authService.getApplications();
  }

  selectApplication(application: TenantApplication): void {
    this.selectedApplication = application;
  }

  closeApplicationDetails(): void {
    this.selectedApplication = null;
  }

  async approve(application: TenantApplication): Promise<void> {
    this.statusMessage = '';
    this.processingApplicationId = application.id;
    try {
      const result = await this.authService.approveApplication(
        application.id,
        application.email,
        'Approved after review.'
      );
      this.statusMessage = result.message;
      this.statusIsError = !result.success || !result.passwordSetupEmailSent || result.smsFailureCount > 0;
    } finally {
      this.processingApplicationId = null;
    }
  }

  async reject(applicationId: string): Promise<void> {
    this.processingApplicationId = applicationId;
    try {
      const result = await this.authService.rejectApplication(applicationId, 'Application did not meet onboarding requirements.');
      this.statusMessage = result.message;
      this.statusIsError = !result.success ||
        ['failed', 'refunded', 'invalid-phone', 'provider-rejected', 'provider-error'].includes(result.smsStatus);
    } finally {
      this.processingApplicationId = null;
    }
  }

  async deleteApplication(application: TenantApplication): Promise<void> {
    const approvedNotice = application.status === 'Approved'
      ? ' The tenant account, tenant record, and lease will not be deleted.'
      : '';
    if (!window.confirm(`Delete the application for ${application.fullname}?${approvedNotice}`)) {
      return;
    }

    this.statusMessage = '';
    this.processingApplicationId = application.id;
    try {
      const result = await this.authService.deleteApplication(application.id);
      this.statusMessage = result.message;
      this.statusIsError = !result.success;
    } finally {
      this.processingApplicationId = null;
    }
  }
}
