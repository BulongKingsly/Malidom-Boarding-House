import { TestBed } from '@angular/core/testing';
import { Room, TenantService } from './tenant.service';

describe('TenantService occupancy and billing rules', () => {
  let service: TenantService;
  let saveRoomSpy: jasmine.Spy<TenantService['saveRoomToFirestore']>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TenantService]
    });
    service = TestBed.inject(TenantService);
    saveRoomSpy = spyOn(service, 'saveRoomToFirestore').and.resolveTo(true);
  });

  it('uses a room-type fallback rent without arrangement-based pricing', () => {
    expect(service.getCalculatedRent({ roomType: 'Single', roomNumber: 101 })).toBe(1200);
    expect(service.getCalculatedRent({ roomType: 'Shared', roomNumber: 201 })).toBe(2100);
    expect(service.getCalculatedRent({ roomType: 'Suite', roomNumber: 301 })).toBe(3200);
  });

  it('applies successful server updates to shared tenant state', () => {
    const tenant = service.ensureTenantProfile({
      name: 'Resident',
      email: 'resident@example.com',
      phone: '',
      roomNumber: '101',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'active',
      balance: -1200
    });
    service.applyServerTenantUpdate(tenant.id, { balance: 0 });

    expect(service.getTenantById(tenant.id)?.balance).toBe(0);
  });

  it('limits Single rooms to one occupant', () => {
    const room = {
      number: 101,
      roomType: 'Single' as const,
      status: 'vacant' as const,
      maxOccupancyCapacity: 3
    };

    expect(service.getRoomCapacity(room)).toBe(1);
    expect(service.isRoomAvailable(room, 1)).toBeTrue();
    expect(service.isRoomAvailable(room, 2)).toBeFalse();
  });

  it('calculates shared-room rent and deposit at a fixed per-person rate and checks remaining capacity', () => {
    const room = {
      number: 203,
      roomType: 'Shared' as const,
      status: 'occupied' as const,
      maxOccupancyCapacity: 4,
      currentOccupants: 2,
      monthlyRent: 2100,
      securityDepositAmount: 2100
    };

    expect(service.calculateRoomChargeShare(room, 2100, 0, 1)).toBe(2100);
    expect(service.calculateRoomChargeShare(room, 2100, 0, 2)).toBe(4200);
    expect(service.isRoomAvailable(room, 2)).toBeTrue();
    expect(service.isRoomAvailable(room, 3)).toBeFalse();
  });

  it('charges a Suite once regardless of occupant count and prevents a second tenant account', async () => {
    const suite: Room = {
      number: 305,
      roomType: 'Suite',
      status: 'vacant',
      maxOccupancyCapacity: 5,
      currentOccupants: 0,
      monthlyRent: 6200
    };
    expect(service.calculateRoomChargeShare(suite, 6200, 3, 3)).toBe(6200);

    await service.addRoom({
      number: suite.number,
      roomType: suite.roomType,
      maxOccupancyCapacity: suite.maxOccupancyCapacity,
      monthlyRent: suite.monthlyRent
    });
    service.addTenant({
      name: 'Suite Resident',
      email: 'suite@example.com',
      phone: '555-0103',
      roomNumber: '305',
      numberOfOccupants: 3,
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 6200,
      status: 'active',
      balance: 0
    });

    expect(service.validateRoomAssignment({
      roomNumber: 305,
      numberOfOccupants: 1
    }).isValid).toBeFalse();
  });

  it("keeps active tenants' fixed per-person rent unchanged when shared-room occupancy changes", async () => {
    await service.addRoom({
      number: 204,
      roomType: 'Shared',
      maxOccupancyCapacity: 4,
      monthlyRent: 2100
    });

    service.addTenant({
      name: 'First Resident',
      email: 'first@example.com',
      phone: '555-0101',
      roomNumber: '204',
      numberOfOccupants: 1,
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 2100,
      status: 'active',
      balance: 0
    });
    const firstTenant = service.getTenantsSnapshot()[0];

    service.addTenant({
      name: 'Second Resident',
      email: 'second@example.com',
      phone: '555-0102',
      roomNumber: '204',
      numberOfOccupants: 1,
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 2100,
      status: 'active',
      balance: 0
    });
    const secondTenant = service.getTenantsSnapshot()[1];

    expect(service.getTenantById(firstTenant.id)?.rentAmount).toBe(2100);
    expect(service.getTenantById(secondTenant.id)?.rentAmount).toBe(2100);

    service.updateTenant(secondTenant.id, { status: 'inactive' });

    expect(service.getTenantById(firstTenant.id)?.rentAmount).toBe(2100);
  });

  it('rejects room assignments that exceed the configured room capacity', () => {
    const result = service.validateRoomAssignment({
      roomNumber: 101,
      numberOfOccupants: 3,
      maxOccupancyCapacity: 2
    });

    expect(result.isValid).toBeFalse();
    expect(result.message).toContain('exceed');
  });

  it('persists richly configured rooms before adding them to the live collection and rejects duplicates', async () => {
    const room = {
      number: 305,
      roomType: 'Suite' as const,
      maxOccupancyCapacity: 5,
      monthlyRent: 6200,
      securityDepositAmount: 5000,
      imageUrl: 'https://example.com/room.jpg',
      description: 'Corner suite with a balcony'
    };

    await expectAsync(service.addRoom(room)).toBeResolvedTo(true);
    expect(service.getRoomsSnapshot().find(item => item.number === 305)).toEqual({
      ...room,
      imageUrls: [room.imageUrl],
      status: 'vacant',
      currentOccupants: 0
    });
    await expectAsync(service.addRoom(room)).toBeResolvedTo(false);
  });

  it('persists a room photo gallery while keeping the first photo as the legacy cover image', async () => {
    const room = {
      number: 308,
      roomType: 'Single' as const,
      maxOccupancyCapacity: 1,
      monthlyRent: 1200,
      imageUrls: ['https://example.com/front.jpg', 'https://example.com/inside.jpg']
    };

    await expectAsync(service.addRoom(room)).toBeResolvedTo(true);

    expect(service.getRoomsSnapshot().find((item) => item.number === 308)).toEqual({
      ...room,
      imageUrl: room.imageUrls[0],
      status: 'vacant',
      currentOccupants: 0
    });
  });

  it('does not add a room to local state when the Firestore write fails', async () => {
    saveRoomSpy.and.rejectWith(new Error('permission-denied'));
    const room = {
      number: 306,
      roomType: 'Single' as const,
      maxOccupancyCapacity: 1,
      monthlyRent: 1200
    };

    await expectAsync(service.addRoom(room)).toBeRejectedWithError('permission-denied');
    expect(service.getRoomsSnapshot().some((item) => item.number === room.number)).toBeFalse();
  });

  it('omits unset optional fields from new room documents', async () => {
    const room = {
      number: 307,
      roomType: 'Single' as const,
      maxOccupancyCapacity: 1,
      monthlyRent: 1200
    };

    await expectAsync(service.addRoom(room)).toBeResolvedTo(true);

    const savedRoom = saveRoomSpy.calls.mostRecent().args[0];
    expect('imageUrl' in savedRoom).toBeFalse();
    expect('description' in savedRoom).toBeFalse();
  });

  it('does not count the current tenant against their room during an edit', () => {
    const result = service.validateRoomAssignment({
      roomNumber: 102,
      numberOfOccupants: 2,
      maxOccupancyCapacity: 2,
      excludingTenantId: '2'
    });

    expect(result.isValid).toBeTrue();
  });

  it('adds an approved tenant account to the management collection only once', async () => {
    await service.addRoom({
      number: 305,
      roomType: 'Suite',
      maxOccupancyCapacity: 5,
      monthlyRent: 6200
    });
    const approvedTenant = {
      name: 'New Resident',
      email: 'new.resident@example.com',
      phone: '555-0100',
      roomNumber: '305',
      roomType: 'Suite' as const,
      numberOfOccupants: 3,
      maxOccupancyCapacity: 5,
      leaseType: 'Regular' as const,
      leaseStartDate: '2026-11-01',
      leaseEndDate: '2027-11-01',
      rentAmount: 6200,
      status: 'active' as const,
      balance: 0
    };

    const first = service.ensureTenantProfile(approvedTenant);
    const second = service.ensureTenantProfile({
      ...approvedTenant,
      email: 'NEW.RESIDENT@example.com'
    });

    expect(second.id).toBe(first.id);
    expect(service.getTenantsSnapshot().filter(
      tenant => tenant.email.toLowerCase() === approvedTenant.email.toLowerCase()
    ).length).toBe(1);
    expect(service.getRoomsSnapshot().find(room => room.number === 305)?.status).toBe('occupied');
  });

  it('applies charges and partial/full payments to tenant balances', () => {
    service.addTenant({
      name: 'New Resident',
      email: 'resident@example.com',
      phone: '555-0100',
      roomNumber: '305',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 6200,
      status: 'active',
      balance: 0
    });
    const tenant = service.getTenantsSnapshot()[0];

    const billedTenant = service.addTenantCharge(tenant.id, 180);
    expect(billedTenant?.balance).toBe(-180);

    const partiallyPaidTenant = service.applyTenantPayment(tenant.id, 70);
    expect(partiallyPaidTenant?.balance).toBe(-110);

    const updatedTenant = service.applyTenantPayment(tenant.id, 110);

    expect(updatedTenant?.balance).toBe(0);
    expect(service.applyTenantPayment(tenant.id, 0)).toBeUndefined();
    expect(service.applyTenantPayment(tenant.id, 1)).toBeUndefined();
  });

  it('calculates the payment status correctly before and after the due date', () => {
    expect(service.calculateRentStatus({
      billedAmount: 3000,
      paidAmount: 3000,
      dueDate: '2025-01-10'
    })).toBe('Paid');

    expect(service.calculateRentStatus({
      billedAmount: 3000,
      paidAmount: 1000,
      dueDate: '2099-01-10'
    })).toBe('Partially Paid');

    expect(service.calculateRentStatus({
      billedAmount: 3000,
      paidAmount: 0,
      dueDate: '2024-05-01'
    })).toBe('Overdue');

    expect(service.calculateRentStatus({
      billedAmount: 3000,
      paidAmount: 1000,
      dueDate: '2024-05-01'
    })).toBe('Overdue');

    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')
    ].join('-');
    expect(service.calculateRentStatus({
      billedAmount: 3000,
      paidAmount: 0,
      dueDate: today
    })).toBe('Unpaid');

    expect(service.calculateRentStatus({
      billedAmount: 3000,
      paidAmount: 0,
      dueDate: '2099-05-01'
    })).toBe('Unpaid');
  });

  it('posts and clears upcoming availability when marking a lease ending within 45 days as non-renewing', async () => {
    const today = new Date();
    const formatDate = (offset: number): string => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    };
    const soonEndDate = formatDate(30);
    const farEndDate = formatDate(70);

    await service.addRoom({
      number: 112,
      roomType: 'Single',
      maxOccupancyCapacity: 1,
      monthlyRent: 1600
    });
    service.addTenant({
      name: 'Leaving Resident',
      email: 'leaving@example.com',
      phone: '09170001111',
      roomNumber: '112',
      numberOfOccupants: 1,
      leaseStartDate: formatDate(-300),
      leaseEndDate: soonEndDate,
      rentAmount: 1600,
      status: 'active',
      balance: 0
    });
    const tenant = service.getTenantsSnapshot()[0];
    expect(service.isRoomAvailable(service.getRoomsSnapshot()[0])).toBeFalse();
    expect(service.isRoomUpcomingAvailable(service.getRoomsSnapshot()[0])).toBeFalse();

    await service.setLeaseNonRenewalListing(tenant, true);
    const listedRoom = service.getRoomsSnapshot().find((room) => room.number === 112)!;
    expect(listedRoom.upcomingAvailableDate).toBe(soonEndDate);
    expect(listedRoom.upcomingAvailableSlots).toBe(1);
    expect(service.isRoomUpcomingAvailable(listedRoom)).toBeTrue();
    expect(service.isRoomBookableOrUpcoming(listedRoom)).toBeTrue();

    await service.setLeaseNonRenewalListing(service.getTenantById(tenant.id)!, false);
    const clearedRoom = service.getRoomsSnapshot().find((room) => room.number === 112)!;
    expect(clearedRoom.upcomingAvailableDate).toBeUndefined();
    expect(service.isRoomUpcomingAvailable(clearedRoom)).toBeFalse();

    await expectAsync(
      service.setLeaseNonRenewalListing({ ...tenant, leaseEndDate: farEndDate }, true)
    ).toBeRejectedWithError(/next 45 days/);
  });
});
