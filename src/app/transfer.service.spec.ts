import { TestBed } from '@angular/core/testing';
import { TransferService } from './transfer.service';
import { NotificationService } from './notification.service';
import { Room, Tenant, TenantService } from './tenant-management/tenant.service';

describe('TransferService', () => {
  let service: TransferService;
  let tenants: Tenant[];
  let rooms: Room[];
  let tenantService: jasmine.SpyObj<TenantService>;
  let notificationService: jasmine.SpyObj<NotificationService>;

  beforeEach(() => {
    rooms = [
      {
        number: 101,
        status: 'occupied',
        roomType: 'Single',
        maxOccupancyCapacity: 1,
        currentOccupants: 1,
        monthlyRent: 1200
      },
      {
        number: 201,
        status: 'vacant',
        roomType: 'Shared',
        maxOccupancyCapacity: 2,
        currentOccupants: 0,
        monthlyRent: 2100
      }
    ];
    tenants = [
      {
        id: 'tenant-1',
        name: 'Juan Dela Cruz',
        email: 'juan@example.com',
        phone: '09171234567',
        roomNumber: '101',
        numberOfOccupants: 1,
        leaseStartDate: '2026-01-01',
        leaseEndDate: '2027-01-01',
        rentAmount: 1200,
        status: 'active',
        balance: 0,
        registeredDate: '2026-01-01'
      }
    ];

    tenantService = jasmine.createSpyObj<TenantService>('TenantService', [
      'getTenantsSnapshot',
      'getRoomsSnapshot',
      'getRoomCapacitySummary',
      'updateTenant',
      'applyServerTenantUpdate'
    ]);
    tenantService.getTenantsSnapshot.and.callFake(() => tenants);
    tenantService.getRoomsSnapshot.and.callFake(() => rooms);
    tenantService.getRoomCapacitySummary.and.callFake((roomNumber: number) => {
      const room = rooms.find((entry) => entry.number === roomNumber);
      const maxOccupancyCapacity = room?.maxOccupancyCapacity ?? 1;
      return {
        roomType: room?.roomType ?? 'Single',
        maxOccupancyCapacity,
        currentOccupants: room?.currentOccupants ?? 0,
        remainingCapacity: Math.max(maxOccupancyCapacity - (room?.currentOccupants ?? 0), 0),
        isAvailable: true
      };
    });
    tenantService.updateTenant.and.callFake((id, updates) => {
      tenants = tenants.map((t) => (t.id === id ? { ...t, ...updates } : t));
    });

    notificationService = jasmine.createSpyObj<NotificationService>('NotificationService', [
      'notifyAdmins',
      'notifyTenant'
    ]);

    TestBed.configureTestingModule({
      providers: [
        TransferService,
        { provide: TenantService, useValue: tenantService },
        { provide: NotificationService, useValue: notificationService }
      ]
    });

    service = TestBed.inject(TransferService);
  });

  it('submits and approves a transfer request when target room has capacity', async () => {
    const submitted = service.submit({
      tenantEmail: 'juan@example.com',
      tenantName: 'Juan Dela Cruz',
      currentRoom: '101',
      requestedRoom: '201',
      reason: 'Need a larger shared room near the stairs.'
    });
    expect(submitted.success).toBeTrue();

    let latestId = '';
    const sub = service.requests$.subscribe((list) => {
      latestId = list[0]?.id ?? '';
    });
    sub.unsubscribe();

    const approved = await service.approve(latestId, 'Admin User', 'Approved for next month.');
    expect(approved.success).toBeTrue();
    expect(tenantService.updateTenant).toHaveBeenCalledWith('tenant-1', { roomNumber: '201' });
    expect(notificationService.notifyTenant).toHaveBeenCalled();

    const secondAttempt = await service.approve(latestId, 'Admin User');
    expect(secondAttempt.success).toBeFalse();
    expect(secondAttempt.message).toContain('already approved');
  });

  it('blocks approval when target room becomes full before decision', async () => {
    const submitted = service.submit({
      tenantEmail: 'juan@example.com',
      tenantName: 'Juan Dela Cruz',
      currentRoom: '101',
      requestedRoom: '201',
      reason: 'Prefer second floor shared unit.'
    });
    expect(submitted.success).toBeTrue();

    let latestId = '';
    const sub = service.requests$.subscribe((list) => {
      latestId = list[0]?.id ?? '';
    });
    sub.unsubscribe();

    tenants.push({
      id: 'tenant-2',
      name: 'Maria Clara',
      email: 'maria@example.com',
      phone: '09170000000',
      roomNumber: '201',
      numberOfOccupants: 2,
      leaseStartDate: '2026-01-01',
      leaseEndDate: '2027-01-01',
      rentAmount: 2100,
      status: 'active',
      balance: 0,
      registeredDate: '2026-01-01'
    });

    const approved = await service.approve(latestId, 'Admin User');
    expect(approved.success).toBeFalse();
    expect(approved.message).toContain("doesn't have enough free space");
    expect(tenantService.updateTenant).not.toHaveBeenCalled();
  });
});
