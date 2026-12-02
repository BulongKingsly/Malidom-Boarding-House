import { Routes } from '@angular/router';
import { adminGuard, tenantGuard, termsConsentGuard } from './auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./landing-page/landing-page.component').then((component) => component.LandingPageComponent)
  },
  {
    path: 'login',
    loadComponent: () => import('./login/login').then((component) => component.Login)
  },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('./forgot-password/forgot-password').then((component) => component.ForgotPassword)
  },
  {
    path: 'terms-and-conditions',
    loadComponent: () =>
      import('./terms-and-conditions/terms-and-conditions.component')
        .then((component) => component.TermsAndConditionsComponent)
  },
  {
    path: 'tenant-application',
    canActivate: [termsConsentGuard],
    loadComponent: () =>
      import('./tenant-application/tenant-application.component')
        .then((component) => component.TenantApplicationComponent)
  },
  {
    path: 'application-status',
    loadComponent: () =>
      import('./application-status/application-status.component')
        .then((component) => component.ApplicationStatusComponent)
  },
  {
    path: 'activate-account',
    loadComponent: () =>
      import('./activate-account/activate-account.component')
        .then((component) => component.ActivateAccountComponent)
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./admin-dashboard/admin-dashboard').then((component) => component.AdminDashboard),
    canActivate: [adminGuard],
    children: [
      {
        path: 'applications',
        loadComponent: () =>
          import('./admin-applications/admin-applications.component')
            .then((component) => component.AdminApplicationsComponent)
      },
      {
        path: 'tenants',
        loadComponent: () =>
          import('./tenant-management/tenant-management.component')
            .then((component) => component.TenantManagementComponent)
      },
      {
        path: 'leases',
        loadComponent: () =>
          import('./admin-leases/lease-management.component')
            .then((component) => component.LeaseManagementComponent)
      },
      {
        path: 'transfers',
        loadComponent: () =>
          import('./admin-transfers/transfer-management.component')
            .then((component) => component.TransferManagementComponent)
      },
      {
        path: 'billing',
        loadComponent: () =>
          import('./admin-billing/billing-management.component')
            .then((component) => component.BillingManagementComponent)
      },
      {
        path: 'maintenance',
        loadComponent: () =>
          import('./admin-maintenance/maintenance-management.component')
            .then((component) => component.MaintenanceManagementComponent)
      },
      {
        path: 'announcements',
        loadComponent: () =>
          import('./admin-announcements/announcement-management.component')
            .then((component) => component.AnnouncementManagementComponent)
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./admin-reports/report-management.component')
            .then((component) => component.ReportManagementComponent)
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./admin-settings/admin-settings.component')
            .then((component) => component.AdminSettingsComponent)
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./admin-profile/admin-profile.component')
            .then((component) => component.AdminProfileComponent)
      }
    ]
  },
  {
    path: 'tenant',
    loadComponent: () =>
      import('./tenant-dashboard/tenant-dashboard').then((component) => component.TenantDashboard),
    canActivate: [tenantGuard],
    children: [
      {
        path: 'billing',
        loadComponent: () =>
          import('./tenant-payments/tenant-payments.component')
            .then((component) => component.TenantPaymentsComponent)
      },
      {
        path: 'payments',
        loadComponent: () =>
          import('./tenant-billing/tenant-billing.component')
            .then((component) => component.TenantBillingComponent)
      },
      {
        path: 'requests',
        loadComponent: () =>
          import('./tenant-requests/tenant-requests.component')
            .then((component) => component.TenantRequestsComponent)
      },
      {
        path: 'announcements',
        loadComponent: () => import('./tenant-notifications/tenant-notifications.component')
          .then((component) => component.TenantNotificationsComponent)
      },
      { path: 'notifications', redirectTo: 'announcements', pathMatch: 'full' },
      {
        path: 'profile',
        loadComponent: () =>
          import('./tenant-profile/tenant-profile.component')
            .then((component) => component.TenantProfileComponent)
      }
    ]
  },
  { path: '**', redirectTo: 'login' }
];
