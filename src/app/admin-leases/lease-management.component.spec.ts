import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { LeaseManagementComponent } from './lease-management.component';
import { Room, Tenant, TenantService } from '../tenant-management/tenant.service';

describe('LeaseManagementComponent room occupancy', () => {
  let fixture: ComponentFixture<LeaseManagementComponent>;
  let component: LeaseManagementComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LeaseManagementComponent],
      providers: [{
        provide: TenantService,
        useValue: {
          rooms$: of([]),
          tenants$: of([]),
          getCalculatedRent: () => 1200,
          getCurrentRoomOccupants: () => 1,
          isRoomAvailable: (room: Room) => room.status === 'vacant',
          isRoomUpcomingAvailable: (room: Room) => Boolean(room.upcomingAvailableDate),
          getRoomCapacity: (room: Room) => room.roomType === 'Single' ? 1 : room.maxOccupancyCapacity ?? 4,
          calculateRoomChargeShare: (_room: Room, amount: number) => amount,
          saveLeaseDetails: jasmine.createSpy('saveLeaseDetails').and.resolveTo(),
          setLeaseNonRenewalListing: jasmine.createSpy('setLeaseNonRenewalListing').and.resolveTo(),
          deleteTenant: jasmine.createSpy('deleteTenant').and.resolveTo({
            message: 'Tenant deleted.',
            authAccountDeleted: true
          })
        }
      }]
    }).compileComponents();

    fixture = TestBed.createComponent(LeaseManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('lists rooms by room number without arrangement filters', () => {
    component.rooms = [
      { number: 305, status: 'vacant', roomType: 'Suite' },
      { number: 203, status: 'occupied', roomType: 'Shared' },
      { number: 101, status: 'vacant', roomType: 'Single' },
      { number: 102, status: 'vacant' }
    ];

    expect(component.filteredRooms.map((room) => room.number)).toEqual([101, 102, 203, 305]);
  });

  it('shows room status, description, and active assigned tenants in the details window', () => {
    const room: Room = {
      number: 203,
      status: 'occupied',
      roomType: 'Shared',
      maxOccupancyCapacity: 3,
      monthlyRent: 2800,
      description: 'Bright room near the common area.'
    };
    const activeTenant: Tenant = {
      id: 'tenant-1',
      name: 'Jordan Resident',
      email: 'jordan@example.com',
      phone: '09123456789',
      roomNumber: '203',
      leaseStartDate: '2026-01-01',
      leaseEndDate: '2027-01-01',
      rentAmount: 2800,
      status: 'active',
      balance: 0,
      registeredDate: '2026-01-01'
    };
    component.rooms = [room];
    component.tenants = [activeTenant, { ...activeTenant, id: 'inactive', status: 'inactive' }];
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('.occupancy-item')
      ?.click();
    fixture.detectChanges();

    const dialog = (fixture.nativeElement as HTMLElement).querySelector('.room-details-dialog');
    expect(dialog?.textContent).toContain('Occupied');
    expect(dialog?.textContent).toContain('Bright room near the common area.');
    expect(dialog?.textContent).toContain('Jordan Resident');
    expect(dialog?.textContent).toContain('1 / 3 occupants');
    expect(dialog?.textContent).not.toContain('inactive');
  });

  it('lists tenants awaiting lease terms separately from active leases', () => {
    const today = new Date();
    const dateString = (offset: number): string => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    };
    const tenant = (id: string, leaseEndDate: string): Tenant => ({
      id,
      name: id,
      email: `${id}@example.com`,
      phone: '',
      roomNumber: '101',
      leaseStartDate: leaseEndDate ? dateString(-30) : '',
      leaseEndDate,
      rentAmount: 1200,
      status: 'active',
      balance: 0,
      registeredDate: dateString(-30)
    });
    component.tenants = [
      tenant('current', dateString(30)),
      { ...tenant('pending', ''), leaseStatus: 'pending', desiredMoveInDate: dateString(5) }
    ];

    expect(component.pendingLeaseTenants.map((item) => item.id)).toEqual(['pending']);
    expect(component.activeLeaseTenants.map((item) => item.id)).toEqual(['current']);
  });

  it('allows renewal only after an active tenant lease has expired', () => {
    const today = new Date();
    const dateString = (offset: number): string => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    };
    const activeTenant: Tenant = {
      id: 'expired',
      name: 'Expired Tenant',
      email: 'expired@example.com',
      phone: '',
      roomNumber: '101',
      leaseStartDate: dateString(-365),
      leaseEndDate: dateString(-1),
      rentAmount: 1200,
      status: 'active',
      balance: 0,
      registeredDate: dateString(-365)
    };
    const currentTenant = { ...activeTenant, leaseEndDate: dateString(1) };
    const inactiveExpiredTenant = { ...activeTenant, status: 'inactive' as const };

    expect(component.canRenewLease(activeTenant)).toBeTrue();
    expect(component.canRenewLease(currentTenant)).toBeFalse();
    expect(component.canRenewLease(inactiveExpiredTenant)).toBeFalse();
  });

  it('saves agreed lease dates and rent to activate a pending lease', async () => {
    const pendingTenant: Tenant = {
      id: 'pending-tenant',
      name: 'Pending Tenant',
      email: 'pending@example.com',
      phone: '',
      roomNumber: '101',
      desiredMoveInDate: '2026-12-01',
      leaseStatus: 'pending',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'active',
      balance: 0,
      registeredDate: '2026-11-12'
    };
    const tenantService = TestBed.inject(TenantService);
    component.openLeaseEditor(pendingTenant);
    component.leaseDraft = {
      startDate: '2026-12-05',
      endDate: '2031-12-04',
      monthlyRent: 3500,
      advanceRentMonths: 3,
      securityDepositMonths: 2
    };

    expect(component.estimatedSecurityDepositAmount).toBe(7000);
    await component.saveLeaseDetails();

    expect(tenantService.saveLeaseDetails).toHaveBeenCalledOnceWith('pending-tenant', {
      leaseStartDate: '2026-12-05',
      leaseEndDate: '2031-12-04',
      rentAmount: 3500,
      advanceRentMonths: 3,
      securityDepositMonths: 2
    });
    expect(component.leaseEditingTenant).toBeNull();
  });

  it('defaults the pending security deposit to one month of agreed rent', () => {
    const pendingTenant: Tenant = {
      id: 'pending-tenant',
      name: 'Pending Tenant',
      email: 'pending@example.com',
      phone: '',
      roomNumber: '101',
      leaseStatus: 'pending',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'active',
      balance: 0,
      registeredDate: '2026-11-12'
    };
    component.rooms = [{
      number: 101,
      status: 'occupied',
      securityDepositAmount: 5000
    }];

    component.openLeaseEditor(pendingTenant);

    expect(component.leaseDraft.securityDepositMonths).toBe(1);
    expect(component.estimatedSecurityDepositAmount).toBe(1200);
    expect(component.leaseDraft.advanceRentMonths).toBe(1);
  });

  it('defaults to one advance-rent month and rejects zero or fractional months', async () => {
    const tenantService = TestBed.inject(TenantService);
    const pendingTenant: Tenant = {
      id: 'pending-tenant',
      name: 'Pending Tenant',
      email: 'pending@example.com',
      phone: '',
      roomNumber: '101',
      leaseStatus: 'pending',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'active',
      balance: 0,
      registeredDate: '2026-11-12'
    };
    component.openLeaseEditor(pendingTenant);
    expect(component.leaseDraft.advanceRentMonths).toBe(1);
    component.leaseDraft = {
      startDate: '2027-01-02',
      endDate: '2028-01-01',
      monthlyRent: 1200,
      advanceRentMonths: 1,
      securityDepositMonths: 0
    };

    await component.saveLeaseDetails();
    expect(tenantService.saveLeaseDetails).toHaveBeenCalledOnceWith('pending-tenant', {
      leaseStartDate: '2027-01-02',
      leaseEndDate: '2028-01-01',
      rentAmount: 1200,
      advanceRentMonths: 1,
      securityDepositMonths: 0
    });

    component.leaseEditingTenant = pendingTenant;
    component.leaseDraft.advanceRentMonths = 0;
    await component.saveLeaseDetails();
    component.leaseDraft.advanceRentMonths = 1.5;
    await component.saveLeaseDetails();
    component.leaseDraft.advanceRentMonths = 1;
    component.leaseDraft.securityDepositMonths = 1.5;
    await component.saveLeaseDetails();

    expect(tenantService.saveLeaseDetails).toHaveBeenCalledTimes(1);
    expect(component.leaseError).toContain('non-negative whole number of deposit months');
  });

  it('rejects invalid lease dates without saving', async () => {
    const tenantService = TestBed.inject(TenantService);
    const pendingTenant: Tenant = {
      id: 'pending-tenant',
      name: 'Pending Tenant',
      email: 'pending@example.com',
      phone: '',
      roomNumber: '101',
      leaseStatus: 'pending',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'active',
      balance: 0,
      registeredDate: '2026-11-12'
    };
    component.openLeaseEditor(pendingTenant);
    component.leaseDraft = {
      startDate: '2027-01-02',
      endDate: '2027-01-01',
      monthlyRent: 1200,
      advanceRentMonths: 2,
      securityDepositMonths: 0
    };

    await component.saveLeaseDetails();

    expect(tenantService.saveLeaseDetails).not.toHaveBeenCalled();
    expect(component.leaseError).toContain('end date on or after the start date');
  });

  it('toggles non-renewal listing for leases expiring within 45 days', async () => {
    const tenantService = TestBed.inject(TenantService);
    const today = new Date();
    const soon = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 20);
    const endDate = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(soon.getDate()).padStart(2, '0')}`;
    const expiringTenant: Tenant = {
      id: 'exp-1',
      name: 'Taylor Tenant',
      email: 'taylor@example.com',
      phone: '',
      roomNumber: '105',
      leaseStartDate: '2026-01-01',
      leaseEndDate: endDate,
      rentAmount: 1500,
      status: 'active',
      balance: 0,
      registeredDate: '2026-01-01'
    };

    expect(component.isWithinNonRenewalWindow(expiringTenant)).toBeTrue();
    await component.toggleNonRenewalListing(expiringTenant);

    expect(tenantService.setLeaseNonRenewalListing).toHaveBeenCalledOnceWith(expiringTenant, true);
    expect(component.nonRenewalFeedback).toContain(`Room 105 is now posted on the landing page as available by ${endDate}`);
  });

  it('tracks the 3-day compliance deadline for pending leases and allows revoking no-shows', async () => {
    const tenantService = TestBed.inject(TenantService);
    const today = new Date();
    const dateOffset = (days: number): string => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const overdueTenant: Tenant = {
      id: 'pending-overdue',
      name: 'No-Show Applicant',
      email: 'noshow@example.com',
      phone: '09170009999',
      roomNumber: '101',
      leaseStatus: 'pending',
      approvedAt: `${dateOffset(-4)}T09:00:00.000Z`,
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1500,
      status: 'active',
      balance: 0,
      registeredDate: dateOffset(-4)
    };
    const withinWindowTenant: Tenant = {
      ...overdueTenant,
      id: 'pending-fresh',
      approvedAt: `${dateOffset(-1)}T09:00:00.000Z`,
      registeredDate: dateOffset(-1)
    };

    expect(component.isPastComplianceDeadline(withinWindowTenant)).toBeFalse();
    expect(component.getComplianceDeadlineLabel(withinWindowTenant)).toBe('2 days left');
    expect(component.isPastComplianceDeadline(overdueTenant)).toBeTrue();
    expect(component.getComplianceDeadlineLabel(overdueTenant)).toContain('Past 3-day deadline');

    spyOn(window, 'confirm').and.returnValue(true);
    await component.revokePendingLease(overdueTenant);

    expect(tenantService.deleteTenant).toHaveBeenCalledOnceWith('pending-overdue');
    expect(component.pendingLeaseFeedback).toContain('Room 101 reopened for waitlisted applicants');
  });
});
