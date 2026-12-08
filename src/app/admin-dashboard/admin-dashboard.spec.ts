import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdminDashboard } from './admin-dashboard';
import { Tenant } from '../tenant-management/tenant.service';
import { TenantApplication } from '../auth.service';
import { MaintenanceRequest } from '../maintenance.service';
import { TenantReport } from '../tenant-report.service';
import { TransferRequest } from '../transfer.service';
import { Room, TenantService } from '../tenant-management/tenant.service';
import { provideRouter } from '@angular/router';
import { AppNotification } from '../notification.service';

describe('AdminDashboard', () => {
  let component: AdminDashboard;
  let fixture: ComponentFixture<AdminDashboard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboard],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminDashboard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders SVG icons for the sidebar, status cards, and quick actions', () => {
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelectorAll('aside nav svg').length).toBe(component.navItems.length);
    for (const card of component.statusCards) {
      const cardElement = Array.from(root.querySelectorAll('.ui-card'))
        .find((element) =>
          element.querySelector('.ui-eyebrow')?.textContent?.trim() === card.label
        );
      expect(cardElement?.querySelector('svg')).withContext(card.label).toBeTruthy();
    }

    const quickActionsSection = Array.from(root.querySelectorAll('div.mb-6'))
      .find((section) =>
        section.querySelector('.ui-eyebrow')?.textContent?.trim() === 'Quick Actions'
      );
    expect(quickActionsSection?.querySelectorAll('button svg').length)
      .toBe(component.quickActions.length);
  });

  it('does not count credit being applied to bills as new monthly revenue', () => {
    const paymentDate = new Date().toISOString().slice(0, 10);
    component.payments = [
      { amount: 9000, paymentDate, method: 'GCash' },
      { amount: 186, paymentDate, method: 'Account Credit' }
    ];

    expect(component.currentMonthRevenue).toBe(9000);
  });

  it('counts overdue bills separately from tenant balance totals', () => {
    component.overdueBillCount = 0;
    component.tenants = [{
      id: 'tenant-with-credit',
      name: 'Tenant',
      email: 'tenant@example.com',
      phone: '5550100',
      roomNumber: '201',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'active',
      balance: -250,
      registeredDate: '2026-11-02'
    } satisfies Tenant];

    expect(component.overduePaymentCount).toBe(0);
    expect(component.statusCards.find((card) => card.label === 'Overdue Payments')?.value).toBe('0');
  });

  it('shows attention counts for each sidebar section', () => {
    component.applications = [{
      id: 'application-1',
      fullname: 'Applicant',
      email: 'applicant@example.com',
      phone: '5550100',
      preferredRoom: 'Room 205',
      numberOfOccupants: 1,
      desiredMoveInDate: '2026-11-02',
      notes: '',
      status: 'Pending',
      submittedAt: '2026-11-02'
    } satisfies TenantApplication];
    component.transferRequests = [{
      id: 'transfer-1',
      tenantEmail: 'tenant@example.com',
      tenantName: 'Tenant',
      occupants: 1,
      currentRoom: '201',
      requestedRoom: '205',
      reason: 'Closer to work',
      status: 'Pending',
      createdAt: '2026-11-02'
    } satisfies TransferRequest];
    component.tenants = [{
      id: 'tenant-1',
      name: 'Tenant',
      email: 'tenant@example.com',
      phone: '5550100',
      roomNumber: '201',
      leaseStartDate: '2026-01-01',
      leaseEndDate: '2027-01-01',
      rentAmount: 1200,
      status: 'active',
      balance: -1200,
      registeredDate: '2026-01-01'
    } satisfies Tenant, {
      id: 'tenant-pending-lease',
      name: 'New Tenant',
      email: 'new.tenant@example.com',
      phone: '5550101',
      roomNumber: '205',
      leaseStatus: 'pending',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'active',
      balance: 0,
      registeredDate: '2026-11-02'
    } satisfies Tenant];
    component.maintenanceRequests = [{
      id: 'maintenance-1',
      title: 'Leaking faucet',
      description: 'Kitchen faucet is leaking.',
      tenant: 'Tenant',
      tenantEmail: 'tenant@example.com',
      room: '201',
      status: 'Pending',
      priority: 'High',
      updated: '2026-11-02'
    } satisfies MaintenanceRequest];
    component.communityNotificationUnreadCount = 1;
    component.tenantReports = [{
      id: 'report-1',
      type: 'Complaint',
      tenant: 'Tenant',
      tenantEmail: 'tenant@example.com',
      room: '201',
      subject: 'Noise',
      description: 'Noise during quiet hours.',
      date: '2026-11-02',
      status: 'Pending',
      priority: 'Normal'
    } satisfies TenantReport];

    expect(component.getBadgeCount('applications')).toBe(1);
    expect(component.getBadgeCount('transfers')).toBe(1);
    expect(component.getBadgeCount('billing')).toBe(0);
    expect(component.getBadgeCount('leases')).toBe(1);
    expect(component.getBadgeCount('maintenance')).toBe(1);
    expect(component.getBadgeCount('announcements')).toBe(1);
    expect(component.getBadgeCount('reports')).toBe(1);
    expect(component.getBadgeCount('settings')).toBe(0);
  });

  it('counts only unread billing notifications and clears them when Billing is opened', () => {
    component.billingNotifications = [{
      id: 'payment-notification',
      recipient: 'admin',
      title: 'Tenant payment received',
      message: 'A tenant paid ₱100.00.',
      type: 'bills',
      read: false,
      createdAt: '2026-11-17T00:00:00.000Z',
      link: '/admin/billing'
    } satisfies AppNotification, {
      id: 'read-payment-notification',
      recipient: 'admin',
      title: 'Older payment',
      message: 'A tenant paid ₱50.00.',
      type: 'bills',
      read: true,
      createdAt: '2026-11-16T00:00:00.000Z',
      link: '/admin/billing'
    } satisfies AppNotification];

    expect(component.getBadgeCount('billing')).toBe(1);
    component.onNavItemClick('billing');

    expect(component.getBadgeCount('billing')).toBe(0);
    expect(component.billingNotifications.every((notification) => notification.read)).toBeTrue();
  });

  it('does not count inactive tenants or tenants with confirmed lease terms in the lease badge', () => {
    component.tenants = [{
      id: 'inactive-pending',
      name: 'Inactive Resident',
      email: 'inactive@example.com',
      phone: '',
      roomNumber: '205',
      leaseStatus: 'pending',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'inactive',
      balance: 0,
      registeredDate: ''
    }, {
      id: 'confirmed',
      name: 'Confirmed Resident',
      email: 'confirmed@example.com',
      phone: '',
      roomNumber: '101',
      leaseStatus: 'active',
      leaseStartDate: '2026-11-01',
      leaseEndDate: '2027-11-01',
      rentAmount: 1200,
      status: 'active',
      balance: 0,
      registeredDate: ''
    }];

    expect(component.getBadgeCount('leases')).toBe(0);
  });

  it('opens room details and saves the edited room fields', async () => {
    const room: Room = {
      number: 205,
      status: 'vacant',
      roomType: 'Shared',
      maxOccupancyCapacity: 4,
      monthlyRent: 2100,
      securityDepositAmount: 3000,
      description: 'Current room description'
    };
    const tenantService = TestBed.inject(TenantService);
    const updateRoomDetails = spyOn(tenantService, 'updateRoomDetails').and.resolveTo();

    component.openRoomDetails(room);
    component.roomDetailsDraft.description = 'Updated room description';
    component.roomDetailsDraft.monthlyRent = 2400;
    component.roomDetailsDraft.securityDepositAmount = 4000;
    await component.saveRoomDetails();

    expect(updateRoomDetails).toHaveBeenCalledOnceWith(205, jasmine.objectContaining({
      monthlyRent: 2400,
      securityDepositAmount: 4000,
      description: 'Updated room description'
    }));
    expect(component.selectedRoom?.description).toBe('Updated room description');
  });

  it('includes the security deposit when creating a room', async () => {
    const tenantService = TestBed.inject(TenantService);
    const addRoom = spyOn(tenantService, 'addRoom').and.resolveTo(true);
    component.openAddRoom();
    component.newRoom.number = 309;
    component.newRoom.securityDepositAmount = 4500;

    await component.addRoom();

    expect(addRoom).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      number: 309,
      securityDepositAmount: 4500
    }));
  });

  it('displays each room security deposit on the admin dashboard', async () => {
    component.isChildRoute = false;
    const tenantService = TestBed.inject(TenantService);
    spyOn(tenantService, 'saveRoomToFirestore').and.resolveTo(true);
    await tenantService.addRoom({
      number: 309,
      roomType: 'Single',
      monthlyRent: 1200,
      securityDepositAmount: 4500
    });
    fixture.detectChanges();

    const roomTile = (fixture.nativeElement as HTMLElement).querySelector('.room-tile');

    expect(roomTile?.textContent).toContain('Deposit:');
    expect(roomTile?.textContent).toContain('4,500');
  });

  it('shows a partially occupied shared room as available until it reaches capacity', () => {
    component.rooms = [{
      number: 205,
      status: 'occupied',
      roomType: 'Shared',
      maxOccupancyCapacity: 4,
      currentOccupants: 2,
      monthlyRent: 4200
    }, {
      number: 206,
      status: 'occupied',
      roomType: 'Shared',
      maxOccupancyCapacity: 4,
      currentOccupants: 4,
      monthlyRent: 4200
    }];

    expect(component.getDashboardRoomStatus(component.rooms[0])).toBe('vacant');
    expect(component.getDashboardRoomStatus(component.rooms[1])).toBe('occupied');
    expect(component.vacantRoomCount).toBe(1);
    expect(component.occupiedRoomCount).toBe(1);
    expect(component.occupancyPercentage).toBe(50);
  });

  it('does not save a room capacity below its active occupant count', async () => {
    const room: Room = {
      number: 205,
      status: 'occupied',
      roomType: 'Shared',
      maxOccupancyCapacity: 4
    };
    const tenantService = TestBed.inject(TenantService);
    const updateRoomDetails = spyOn(tenantService, 'updateRoomDetails').and.resolveTo();
    component.tenants = [{
      id: 'tenant-1',
      name: 'Current Tenant',
      email: 'tenant@example.com',
      phone: '',
      roomNumber: '205',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 2100,
      status: 'active',
      balance: 0,
      registeredDate: ''
    }, {
      id: 'tenant-2',
      name: 'Second Tenant',
      email: 'second@example.com',
      phone: '',
      roomNumber: '205',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 2100,
      status: 'active',
      balance: 0,
      registeredDate: ''
    }];

    component.openRoomDetails(room);
    component.roomDetailsDraft.maxOccupancyCapacity = 1;
    await component.saveRoomDetails();

    expect(updateRoomDetails).not.toHaveBeenCalled();
    expect(component.roomDetailsError).toContain('2 current occupant(s)');
  });

  it('accepts multiple room photos in one selection', () => {
    spyOn(URL, 'createObjectURL').and.returnValues('blob:room-photo-1', 'blob:room-photo-2');
    const files = [
      new File(['photo one'], 'room-one.jpg', { type: 'image/jpeg' }),
      new File(['photo two'], 'room-two.png', { type: 'image/png' })
    ];

    component.handleRoomPhotoInput({
      target: { files }
    } as unknown as Event, 'new');

    expect(component.roomPhotos.length).toBe(2);
    expect(component.roomPhotos.map((photo) => photo.file.name)).toEqual([
      'room-one.jpg',
      'room-two.png'
    ]);
  });

  it('uses an inline SVG placeholder and clean title for rooms without photos', async () => {
    component.isChildRoute = false;
    const tenantService = TestBed.inject(TenantService);
    spyOn(tenantService, 'saveRoomToFirestore').and.resolveTo(true);
    await tenantService.addRoom({
      number: 105,
      roomType: 'Single',
      monthlyRent: 1500
    });
    fixture.detectChanges();

    const roomTile = (fixture.nativeElement as HTMLElement).querySelector('.room-tile') as HTMLButtonElement;
    expect(roomTile).toBeTruthy();
    expect(roomTile.title).toContain('·');
    expect(roomTile.title).not.toContain('?');
    expect(roomTile.querySelector('.room-tile-placeholder svg')).toBeTruthy();
  });

  it('keeps room photo labels aligned when editing and removing saved room photos', async () => {
    const room: Room = {
      number: 208,
      status: 'vacant',
      roomType: 'Suite',
      maxOccupancyCapacity: 4,
      monthlyRent: 3200,
      securityDepositAmount: 3200,
      imageUrls: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
      imageLabels: ['Living Room', 'Bedroom']
    };
    const tenantService = TestBed.inject(TenantService);
    const updateRoomDetails = spyOn(tenantService, 'updateRoomDetails').and.resolveTo();

    component.openRoomDetails(room);
    expect(component.roomDetailsImageLabels).toEqual(['Living Room', 'Bedroom']);

    component.roomDetailsImageLabels[1] = 'Master Bedroom';
    component.removeRoomDetailsPhoto(0);
    await component.saveRoomDetails();

    expect(updateRoomDetails).toHaveBeenCalledOnceWith(208, jasmine.objectContaining({
      imageUrls: ['https://example.com/b.jpg'],
      imageLabels: ['Master Bedroom']
    }));
    expect(component.selectedRoom?.imageLabels).toEqual(['Master Bedroom']);
  });
});
