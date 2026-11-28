import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { TenantReport, TenantReportService } from './tenant-report.service';

describe('TenantReportService request decisions', () => {
  let service: TenantReportService;
  let authService: jasmine.SpyObj<AuthService>;

  const report: TenantReport = {
    id: 'extension-report',
    type: 'Billing Extension',
    tenant: 'Test Tenant',
    tenantEmail: 'test.tenant@example.com',
    tenantId: 'tenant-1',
    room: '101',
    subject: 'Billing extension: Penalties',
    description: 'Reason: temporary hardship',
    date: '2026-11-18T00:00:00.000Z',
    status: 'Pending',
    priority: 'Normal',
    billId: 'penalty-bill',
    billCategory: 'Penalties',
    requestedDueDate: '2026-12-03'
  };

  beforeEach(() => {
    authService = jasmine.createSpyObj<AuthService>(
      'AuthService',
      [
        'getCurrentUser',
        'decideBillingExtension',
        'submitLeaseRenewalRequest',
        'decideLeaseRenewalRequest'
      ]
    );
    authService.getCurrentUser.and.returnValue({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'admin',
      accountStatus: 'active',
      createdAt: '',
      updatedAt: ''
    });
    authService.decideBillingExtension.and.resolveTo({
      billId: 'penalty-bill',
      dueDate: '2026-12-03'
    });
    authService.submitLeaseRenewalRequest.and.resolveTo({ reportId: 'renewal-report' });
    authService.decideLeaseRenewalRequest.and.resolveTo({ leaseEndDate: '2027-11-18' });
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: authService }]
    });
    service = TestBed.inject(TenantReportService);
  });

  it('uses the atomic callable to approve an extension', async () => {
    await service.decideBillingExtension(report, 'Approved', 'okay sure');

    expect(authService.decideBillingExtension).toHaveBeenCalledWith({
      reportId: report.id,
      status: 'Approved',
      reply: 'okay sure'
    });
  });

  it('surfaces callable failures instead of marking the request approved locally', async () => {
    const failure = new Error('callable unavailable');
    authService.decideBillingExtension.and.rejectWith(failure);

    await expectAsync(
      service.decideBillingExtension(report, 'Approved', 'okay sure')
    ).toBeRejectedWith(failure);
  });

  it('submits a lease renewal through the authenticated callable', async () => {
    await service.submitLeaseRenewal('2027-11-18');

    expect(authService.submitLeaseRenewalRequest).toHaveBeenCalledWith({
      requestedLeaseEndDate: '2027-11-18'
    });
  });

  it('sends the admin-selected date and optional reply to the decision callable', async () => {
    const renewalReport: TenantReport = {
      ...report,
      id: 'renewal-report',
      type: 'Lease Renewal',
      subject: 'Lease renewal request',
      currentLeaseEndDate: '2026-11-20',
      requestedLeaseEndDate: '2027-11-20'
    };

    await service.decideLeaseRenewal(
      renewalReport,
      'Approved',
      '2027-06-20',
      'We can renew through June.'
    );

    expect(authService.decideLeaseRenewalRequest).toHaveBeenCalledWith({
      reportId: renewalReport.id,
      status: 'Approved',
      approvedLeaseEndDate: '2027-06-20',
      reply: 'We can renew through June.'
    });
  });
});
