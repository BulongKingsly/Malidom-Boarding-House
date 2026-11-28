import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../auth.service';
import { MaintenanceService } from '../maintenance.service';
import { NotificationService } from '../notification.service';
import { TenantReportService } from '../tenant-report.service';
import { TenantService } from '../tenant-management/tenant.service';
import { TransferService } from '../transfer.service';
import { TenantRequestsComponent } from './tenant-requests.component';

describe('TenantRequestsComponent', () => {
  let fixture: ComponentFixture<TenantRequestsComponent>;
  let component: TenantRequestsComponent;
  let maintenanceService: jasmine.SpyObj<MaintenanceService>;
  let tenantReportService: jasmine.SpyObj<TenantReportService>;
  let notificationService: jasmine.SpyObj<NotificationService>;

  const tenant = {
    id: 'tenant-1',
    name: 'Test Tenant',
    email: 'tenant@example.com',
    phone: '',
    roomNumber: '101',
    leaseStartDate: '2026-01-01',
    leaseEndDate: '2026-12-01',
    rentAmount: 1000,
    status: 'active' as const,
    balance: 0,
    registeredDate: '2026-01-01'
  };

  beforeEach(async () => {
    maintenanceService = jasmine.createSpyObj<MaintenanceService>(
      'MaintenanceService',
      ['submit', 'respondToInformation'],
      { requests$: of([]) }
    );
    tenantReportService = jasmine.createSpyObj<TenantReportService>(
      'TenantReportService',
      [
        'submit',
        'submitWithPhotos',
        'submitLeaseRenewal',
        'submitPropertyDamage',
        'respondToInformation'
      ],
      { reports$: of([]) }
    );
    notificationService = jasmine.createSpyObj<NotificationService>(
      'NotificationService',
      ['notifyAdmins']
    );
    const transferService = jasmine.createSpyObj<TransferService>(
      'TransferService',
      ['forTenant$', 'getAvailableRooms', 'submit']
    );
    transferService.forTenant$.and.returnValue(of([]));
    transferService.getAvailableRooms.and.returnValue([]);

    await TestBed.configureTestingModule({
      imports: [TenantRequestsComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            getCurrentUser: () => ({
              id: tenant.id,
              email: tenant.email,
              fullname: tenant.name,
              role: 'tenant',
              accountStatus: 'active',
              createdAt: '',
              updatedAt: ''
            }),
            getCurrentUserWhenReady: async () => ({
              id: tenant.id,
              email: tenant.email,
              fullname: tenant.name,
              role: 'tenant',
              accountStatus: 'active',
              createdAt: '',
              updatedAt: ''
            })
          }
        },
        { provide: MaintenanceService, useValue: maintenanceService },
        { provide: TenantReportService, useValue: tenantReportService },
        { provide: NotificationService, useValue: notificationService },
        {
          provide: TenantService,
          useValue: { tenants$: of([tenant]) }
        },
        { provide: TransferService, useValue: transferService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantRequestsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('offers all six request and report types in one selector', () => {
    const select = fixture.nativeElement.querySelector('#requestType') as HTMLSelectElement;
    expect(select.options.length).toBe(7);
    expect(Array.from(select.options).map((option) => option.textContent?.trim())).toContain(
      'Property Damage Incident Report'
    );
  });

  it('submits the selected property damage report and notifies management', async () => {
    component.selectedType = 'Property Damage Incident Report';
    component.damageLocation = '101';
    component.incidentDate = '2026-11-20';
    component.damageDescription = 'A damaged window was found.';

    await component.submitSelectedRequest();

    expect(tenantReportService.submitPropertyDamage).toHaveBeenCalledWith({
      tenant: tenant.name,
      tenantEmail: tenant.email,
      tenantId: tenant.id,
      room: '101',
      incidentDate: '2026-11-20',
      description: 'A damaged window was found.',
      photos: []
    });
    expect(notificationService.notifyAdmins).toHaveBeenCalled();
    expect(component.formError).toBeFalse();
  });

  it('submits maintenance and complaint photos through their existing request records', async () => {
    const photo = new File(['image'], 'evidence.jpg', { type: 'image/jpeg' });
    component.selectedType = 'Maintenance Request';
    component.maintenanceDetails = 'Leaking sink under the counter.';
    component.maintenancePhotos = [photo];
    await component.submitSelectedRequest();

    expect(maintenanceService.submit).toHaveBeenCalledWith(jasmine.objectContaining({
      tenantId: tenant.id,
      photos: [photo]
    }));

    component.selectedType = 'Complaint Report';
    component.complaintTitle = 'Water damage';
    component.complaintText = 'Water is entering the room.';
    component.complaintPhotos = [photo];
    await component.submitSelectedRequest();

    expect(tenantReportService.submitWithPhotos).toHaveBeenCalledWith(jasmine.objectContaining({
      tenantId: tenant.id,
      photos: [photo]
    }));
  });

  it('notifies administrators when a maintenance request is submitted', async () => {
    component.selectedType = 'Maintenance Request';
    component.maintenanceDetails = 'Leaking sink under the counter.';

    await component.submitSelectedRequest();

    expect(notificationService.notifyAdmins).toHaveBeenCalledWith(jasmine.objectContaining({
      title: 'New maintenance request',
      type: 'requests',
      link: '/admin/maintenance'
    }));
  });

  it('keeps maintenance, report, and transfer submissions together in history', () => {
    component.maintenanceRequests = [{
      id: 'maintenance-1',
      title: 'Plumbing',
      description: 'Leaking sink',
      tenant: tenant.name,
      tenantEmail: tenant.email,
      room: '101',
      status: 'Pending',
      priority: 'Medium',
      updated: '2026-11-20T00:00:00Z'
    }];
    component.myReports = [{
      id: 'complaint-1',
      type: 'Complaint',
      tenant: tenant.name,
      tenantEmail: tenant.email,
      room: '101',
      subject: 'Noise',
      description: 'Loud noise',
      date: '2026-11-19T00:00:00Z',
      status: 'Pending',
      priority: 'Normal'
    }];
    component.myTransfers = [{
      id: 'transfer-1',
      tenantEmail: tenant.email,
      tenantName: tenant.name,
      occupants: 1,
      currentRoom: '101',
      requestedRoom: '102',
      reason: 'Accessibility',
      status: 'Pending',
      createdAt: '2026-11-18T00:00:00Z'
    }];

    expect(component.historyEntries.map((entry) => entry.type)).toEqual([
      'Maintenance Request',
      'Complaint',
      'Room Transfer Request'
    ]);
  });

  it('reuses the built history list until one of its source collections changes', () => {
    const firstHistory = component.historyEntries;

    expect(component.historyEntries).toBe(firstHistory);

    component.maintenanceRequests = [...component.maintenanceRequests];

    expect(component.historyEntries).not.toBe(firstHistory);
  });

  it('filters submitted history by request type and searches request details', () => {
    component.myReports = [{
      id: 'complaint-1',
      type: 'Complaint',
      tenant: tenant.name,
      tenantEmail: tenant.email,
      room: '101',
      subject: 'Noise complaint',
      description: 'Neighbor partying late at night',
      date: '2026-11-19T00:00:00Z',
      status: 'Pending',
      priority: 'Normal'
    }, {
      id: 'extension-1',
      type: 'Billing Extension',
      tenant: tenant.name,
      tenantEmail: tenant.email,
      room: '101',
      subject: 'Billing extension',
      description: 'Unexpected expense',
      date: '2026-11-18T00:00:00Z',
      status: 'Pending',
      priority: 'Normal'
    }];
    component.historyTypeFilter = 'Complaint';

    expect(component.filteredHistoryEntries.map((entry) => entry.id)).toEqual(['complaint-1']);

    component.historyTypeFilter = 'all';
    component.historySearchQuery = 'unexpected expense';

    expect(component.filteredHistoryEntries.map((entry) => entry.id)).toEqual(['extension-1']);
  });

  it('lets tenants answer an information request and sends the reply to its request service', async () => {
    component.maintenanceRequests = [{
      id: 'maintenance-1',
      title: 'Plumbing',
      description: 'Leaking sink',
      tenant: tenant.name,
      tenantEmail: tenant.email,
      tenantId: tenant.id,
      room: '101',
      status: 'Needs Information',
      priority: 'Medium',
      updated: '2026-11-20T00:00:00Z'
    }];
    component.myReports = [{
      id: 'complaint-1',
      type: 'Complaint',
      tenant: tenant.name,
      tenantEmail: tenant.email,
      tenantId: tenant.id,
      room: '101',
      subject: 'Noise',
      description: 'Loud noise',
      date: '2026-11-19T00:00:00Z',
      status: 'Needs Information',
      priority: 'Normal'
    }];

    const maintenanceEntry = component.historyEntries.find(
      (entry) => entry.source === 'maintenance'
    )!;
    const reportEntry = component.historyEntries.find(
      (entry) => entry.source === 'report'
    )!;
    component.tenantResponses[maintenanceEntry.id] = 'It happens every morning.';
    component.tenantResponses[reportEntry.id] = 'It is coming from room 102.';

    await component.respondToInformation(maintenanceEntry);
    await component.respondToInformation(reportEntry);

    expect(maintenanceService.respondToInformation).toHaveBeenCalledWith(
      component.maintenanceRequests[0],
      'It happens every morning.',
      []
    );
    expect(tenantReportService.respondToInformation).toHaveBeenCalledWith(
      component.myReports[0],
      'It is coming from room 102.',
      []
    );
  });

  it('allows a photo-only response to an information request', async () => {
    component.maintenanceRequests = [{
      id: 'maintenance-1',
      title: 'Plumbing',
      description: 'Leaking sink',
      tenant: tenant.name,
      tenantEmail: tenant.email,
      tenantId: tenant.id,
      room: '101',
      status: 'Needs Information',
      priority: 'Medium',
      updated: '2026-11-20T00:00:00Z'
    }];
    const entry = component.historyEntries[0];
    const photo = new File(['image'], 'leak.jpg', { type: 'image/jpeg' });
    component.responsePhotos[entry.id] = [photo];

    await component.respondToInformation(entry);

    expect(maintenanceService.respondToInformation).toHaveBeenCalledWith(
      component.maintenanceRequests[0],
      '',
      [photo]
    );
    expect(component.responseErrors[entry.id]).toBe('');
  });
});
