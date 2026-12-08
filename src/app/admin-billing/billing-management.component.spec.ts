import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../auth.service';
import { TenantService } from '../tenant-management/tenant.service';
import { BillingManagementComponent } from './billing-management.component';

describe('BillingManagementComponent', () => {
  let fixture: ComponentFixture<BillingManagementComponent>;
  let component: BillingManagementComponent;
  let tenantService: TenantService;
  let authService: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    authService = jasmine.createSpyObj<AuthService>('AuthService', [
      'createTenantBill',
      'updateTenantBill',
      'createRoomBill',
      'recordTenantPayment',
      'verifyTenantPaymentSubmission'
    ]);
    authService.createTenantBill.and.resolveTo({ billId: 'bill-1', balance: -100 });
    authService.updateTenantBill.and.resolveTo({
      billId: 'bill-1',
      tenantId: 'tenant-1',
      balance: -850,
      amount: 850,
      balanceDue: 850,
      status: 'Unpaid'
    });
    authService.createRoomBill.and.resolveTo({
      roomNumber: '102',
      totalAmount: 300,
      billCount: 1,
      billIds: [],
      tenantBalances: []
    });
    authService.recordTenantPayment.and.resolveTo(0);
    authService.verifyTenantPaymentSubmission.and.callFake(async ({ decision }) => ({
      status: decision === 'approve' ? 'VERIFIED' : 'REJECTED',
      ...(decision === 'approve' ? { balance: -25 } : {})
    }));
    await TestBed.configureTestingModule({
      imports: [BillingManagementComponent],
      providers: [
        TenantService,
        { provide: AuthService, useValue: authService },
        { provide: ActivatedRoute, useValue: { fragment: of(null) } }
      ]
    }).compileComponents();

    tenantService = TestBed.inject(TenantService);
    tenantService.addTenant({
      name: 'Current Tenant',
      email: 'current@example.com',
      phone: '',
      roomNumber: '101',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'active',
      balance: -125
    });
    tenantService.addTenant({
      name: 'Settled Tenant',
      email: 'settled@example.com',
      phone: '',
      roomNumber: '102',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'active',
      balance: 0
    });
    fixture = TestBed.createComponent(BillingManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows individual Firestore bills instead of synthesized tenant balances', () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.tenantBills = [{
      id: 'bill-1',
      tenantId: tenant.id,
      category: 'Utilities',
      description: 'Utilities',
      amount: 125,
      amountPaid: 0,
      balanceDue: 125,
      dueDate: '2099-12-31',
      status: 'Unpaid'
    }];

    expect(component.filteredBills.map((bill) => bill.name)).toEqual(['Current Tenant']);
    expect(component.filteredBills[0]).toEqual(jasmine.objectContaining({
      category: 'Utilities',
      amount: 125,
      amountPaid: 0,
      balanceDue: 125,
      status: 'Unpaid'
    }));
  });

  it('keeps payment method configuration out of Admin Billing', () => {
    expect(fixture.nativeElement.textContent).not.toContain('Payment Methods & Account Settings');
    expect(fixture.nativeElement.querySelector('.payment-settings-section')).toBeNull();
  });

  it('uses the live bill due date in the admin billing row', () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.tenantBills = [{
      id: 'penalty-bill',
      tenantId: tenant.id,
      category: 'Penalties',
      amount: 65,
      amountPaid: 0,
      balanceDue: 65,
      dueDate: '2026-12-03',
      status: 'Unpaid'
    }];

    expect(component.filteredBills[0].dueDate).toBe('2026-12-03');
  });

  it('keeps bill columns and financial values labeled for responsive cards', () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.tenantBills = [{
      id: 'overdue-rent-bill',
      tenantId: tenant.id,
      tenantName: tenant.name,
      roomNumber: tenant.roomNumber,
      category: 'Rent',
      amount: 1000,
      amountPaid: 200,
      balanceDue: 800,
      dueDate: '2026-01-01',
      status: 'Overdue',
      overdueSurcharge: 25,
      overdueSurchargeApplied: true
    }];
    fixture.detectChanges();

    const row = fixture.nativeElement.querySelector(
      '#billing-bills tbody tr'
    ) as HTMLElement;
    const labels = Array.from(row.querySelectorAll('td[data-label]'))
      .map((cell) => cell.getAttribute('data-label'));

    expect(labels).toEqual([
      'Tenant',
      'Room',
      'Bill',
      'Original Bill',
      'Overdue Surcharge',
      'Total Due',
      'Amount Paid',
      'Balance Due',
      'Due Date',
      'Status',
      'Statement'
    ]);
    expect(row.textContent).toContain('₱1,000.00');
    expect(row.textContent).toContain('₱25.00');
    expect(row.textContent).toContain('₱1,025.00');
    expect(row.textContent).toContain('₱200.00');
    expect(row.textContent).toContain('₱800.00');
  });

  it('opens the description popup from an admin Penalties bill row', () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.tenantBills = [{
      id: 'penalty-bill',
      tenantId: tenant.id,
      category: 'Penalties',
      description: 'Penalties · Late payment fee',
      amount: 25,
      amountPaid: 0,
      balanceDue: 25,
      dueDate: '2099-12-31',
      status: 'Unpaid'
    }];
    fixture.detectChanges();

    const categoryButton = fixture.nativeElement.querySelector(
      'button[aria-label="View description for Penalties"]'
    ) as HTMLButtonElement;
    expect(categoryButton).toBeTruthy();
    categoryButton.click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector(
      '.admin-bill-description-dialog'
    ) as HTMLDialogElement;
    expect(dialog).toBeTruthy();
    expect(dialog.open).toBeTrue();
    const dialogBounds = dialog.getBoundingClientRect();
    expect(dialogBounds.width).toBeGreaterThan(0);
    expect(dialogBounds.height).toBeGreaterThan(0);
    expect(dialogBounds.left).toBeGreaterThanOrEqual(0);
    expect(dialogBounds.top).toBeGreaterThanOrEqual(0);
    expect(Math.abs(dialogBounds.left + dialogBounds.width / 2 - window.innerWidth / 2))
      .toBeLessThan(6);
    expect(Math.abs(dialogBounds.top + dialogBounds.height / 2 - window.innerHeight / 2))
      .toBeLessThan(6);
    expect(dialog.textContent).toContain('Bill description');
    expect(dialog.textContent).toContain('Penalties');
    expect(dialog.textContent).toContain('Late payment fee');
    expect(dialog.textContent).toContain('₱25.00');
    expect(dialog.textContent).not.toContain('?25.00');
    expect(dialog.querySelector('#admin-bill-description-title')?.textContent).toContain('Penalties');
  });

  it('orders bills by posting date with the newest first', () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.tenantBills = [
      {
        id: 'later-posted',
        tenantId: tenant.id,
        amount: 100,
        amountPaid: 0,
        balanceDue: 100,
        dueDate: '2026-11-15',
        createdAt: '2026-11-12T10:00:00.000Z'
      },
      {
        id: 'earlier-posted',
        tenantId: tenant.id,
        amount: 50,
        amountPaid: 0,
        balanceDue: 50,
        dueDate: '2026-12-01',
        createdAt: '2026-11-10T10:00:00.000Z'
      }
    ];

    expect(component.filteredBills.map((bill) => bill.id))
      .toEqual(['later-posted', 'earlier-posted']);
  });

  it('filters individual bills by paid, partially paid, unpaid, and overdue status', () => {
    const currentTenant = tenantService.getTenantsSnapshot().find(
      (tenant) => tenant.email === 'current@example.com'
    )!;
    const settledTenant = tenantService.getTenantsSnapshot().find(
      (tenant) => tenant.email === 'settled@example.com'
    )!;
    component.tenantBills = [
      {
        id: 'paid-bill',
        tenantId: currentTenant.id,
        category: 'Rent',
        amount: 1200,
        amountPaid: 1200,
        balanceDue: 0,
        dueDate: '2000-01-01',
        status: 'Paid'
      },
      {
        id: 'partial-bill',
        tenantId: settledTenant.id,
        category: 'Utilities',
        amount: 100,
        amountPaid: 25,
        balanceDue: 75,
        dueDate: '2099-01-01',
        status: 'Unpaid'
      },
      {
        id: 'unpaid-bill',
        tenantId: currentTenant.id,
        category: 'Internet Fees',
        amount: 50,
        amountPaid: 0,
        balanceDue: 50,
        dueDate: '2099-12-31',
        status: 'Unpaid'
      },
      {
        id: 'overdue-bill',
        tenantId: settledTenant.id,
        category: 'Penalties',
        amount: 75,
        amountPaid: 0,
        balanceDue: 75,
        dueDate: '2000-01-01',
        status: 'Unpaid'
      }
    ];

    expect(component.billStatuses).toEqual(['Paid', 'Partially Paid', 'Unpaid', 'Overdue']);
    for (const status of component.billStatuses) {
      component.statusFilter = status;
      expect(component.filteredBills.length).toBe(1);
      expect(component.filteredBills[0].status).toBe(status);
    }

    component.statusFilter = 'All';
    component.searchQuery = 'penalties';
    expect(component.filteredBills.map((bill) => bill.id)).toEqual(['overdue-bill']);
  });

  it('filters bills by category and combines category with status', () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.tenantBills = [
      {
        id: 'rent-bill',
        tenantId: tenant.id,
        category: 'Rent',
        amount: 1200,
        amountPaid: 0,
        balanceDue: 1200,
        dueDate: '2099-12-31',
        status: 'Unpaid'
      },
      {
        id: 'utilities-bill',
        tenantId: tenant.id,
        category: 'Utilities',
        amount: 100,
        amountPaid: 25,
        balanceDue: 75,
        dueDate: '2099-12-31',
        status: 'Unpaid'
      }
    ];

    component.categoryFilter = 'Utilities';
    expect(component.filteredBills.map((bill) => bill.id)).toEqual(['utilities-bill']);

    component.statusFilter = 'Partially Paid';
    expect(component.filteredBills.map((bill) => bill.id)).toEqual(['utilities-bill']);

    component.categoryFilter = 'Rent';
    expect(component.filteredBills).toEqual([]);
  });

  it('marks partially paid bills overdue when their due date has passed', () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.tenantBills = [{
      id: 'partial-overdue-bill',
      tenantId: tenant.id,
      category: 'Rent',
      amount: 100,
      amountPaid: 25,
      balanceDue: 75,
      dueDate: '2000-01-01',
      status: 'Unpaid'
    }];

    expect(component.filteredBills[0].status).toBe('Overdue');
  });

  it('calculates water bills directly from total amount due and electricity bills from meter readings', () => {
    component.onUtilityTypeChange('water');
    component.waterTotalAmount = 350;
    component.calculateBill();
    expect(component.amount).toBe(350);

    component.onUtilityTypeChange('electricity');
    component.electricityPreviousReading = 0;
    component.electricityCurrentReading = 22;
    component.electricityRate = 8;
    component.lateSurchargeAmount = null;
    component.calculateBill();
    expect(component.utilityValidationError).toBe('');
    expect(component.amount).toBe(176);
  });

  it('creates separate water bills using only reading period, total amount due, surcharge, and due date', async () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.selectedTenant = tenant;
    component.onUtilityTypeChange('water');
    component.utilityPeriodStart = '2026-11-01';
    component.utilityPeriodEnd = '2026-11-30';
    component.utilityDueDate = '2026-12-10';
    component.waterTotalAmount = 420;
    component.lateSurchargeAmount = 50;
    component.calculateBill();
    authService.createRoomBill.and.resolveTo({
      roomNumber: '102',
      totalAmount: 420,
      billCount: 1,
      billIds: ['water-bill'],
      tenantBalances: [{ tenantId: tenant.id, balance: -420 }]
    });

    await component.generateBill();

    expect(authService.createRoomBill).toHaveBeenCalledWith(jasmine.objectContaining({
      tenantId: tenant.id,
      totalAmount: 420,
      dueDate: '2026-12-10',
      category: 'Utilities',
      description: 'Water bill · 2026-11-01 to 2026-11-30',
      overdueSurcharge: 50,
      utilityDetails: jasmine.objectContaining({
        utilityType: 'water',
        readingPeriodStart: '2026-11-01',
        readingPeriodEnd: '2026-11-30',
        waterAmount: 420,
        waterUnits: 0,
        waterRate: 0,
        lateSurchargeAmount: 50,
        roomTotalAmount: 420
      })
    }));
  });

  it('creates separate electricity bills using E.R, VATC, FC, and room split, then preserves shared cycle settings', async () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.selectedTenant = tenant;
    component.onUtilityTypeChange('electricity');
    component.utilityPeriodStart = '2026-09-28';
    component.utilityPeriodEnd = '2026-10-24';
    component.utilityDueDate = '2026-11-18';
    component.electricityPreviousReading = 3543;
    component.electricityCurrentReading = 3743;
    component.electricityRate = 11;
    component.electricityVatcAmount = 687.92;
    component.electricityFcAmount = 5;
    component.electricitySharedRoomCount = 4;
    component.onElectricitySharedRoomCountChange();
    component.lateSurchargeAmount = 75;
    component.calculateBill();

    expect(component.electricityEnergyCharge).toBe(2200);
    expect(component.electricitySharedChargePerRoom).toBe(173.23);
    expect(component.amount).toBe(2373.23);

    authService.createRoomBill.and.resolveTo({
      roomNumber: '102',
      totalAmount: 2373.23,
      billCount: 1,
      billIds: ['electricity-bill'],
      tenantBalances: [{ tenantId: tenant.id, balance: -2373.23 }]
    });

    await component.generateBill();

    expect(authService.createRoomBill).toHaveBeenCalledWith(jasmine.objectContaining({
      tenantId: tenant.id,
      totalAmount: 2373.23,
      dueDate: '2026-11-18',
      category: 'Utilities',
      description: 'Electricity bill · 2026-09-28 to 2026-10-24',
      overdueSurcharge: 75,
      utilityDetails: jasmine.objectContaining({
        utilityType: 'electricity',
        readingPeriodStart: '2026-09-28',
        readingPeriodEnd: '2026-10-24',
        electricityPreviousReading: 3543,
        electricityCurrentReading: 3743,
        electricityRate: 11,
        vatcAmount: 687.92,
        fcAmount: 5,
        sharedRoomCount: 4,
        sharedChargePerRoom: 173.23,
        additionalCharges: 173.23,
        lateSurchargeAmount: 75,
        roomTotalAmount: 2373.23
      })
    }));

    expect(component.selectedTenant).toBeNull();
    expect(component.electricityPreviousReading).toBe(0);
    expect(component.electricityCurrentReading).toBe(0);
    expect(component.electricityCyclePreserved).toBeTrue();
    expect(component.utilityType).toBe('electricity');
    expect(component.electricityRate).toBe(11);
    expect(component.electricityVatcAmount).toBe(687.92);
    expect(component.electricityFcAmount).toBe(5);
    expect(component.electricitySharedRoomCount).toBe(4);
    expect(component.utilityPeriodStart).toBe('2026-09-28');
    expect(component.utilityPeriodEnd).toBe('2026-10-24');
  });

  it('auto-fills previous electricity reading from the room last electricity bill and renders VATC + FC on the statement', () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.tenantBills = [{
      id: 'prev-elec-bill',
      tenantId: tenant.id,
      roomNumber: tenant.roomNumber,
      category: 'Utilities',
      amount: 2373.23,
      amountPaid: 0,
      balanceDue: 2373.23,
      dueDate: '2026-11-18',
      status: 'Unpaid',
      utilityDetails: {
        utilityType: 'electricity',
        readingPeriodStart: '2026-09-28',
        readingPeriodEnd: '2026-10-24',
        waterUnits: 0,
        waterRate: 0,
        electricityPreviousReading: 3543,
        electricityCurrentReading: 3743,
        electricityRate: 11,
        vatcAmount: 687.92,
        fcAmount: 5,
        sharedRoomCount: 4,
        sharedChargePerRoom: 173.23,
        additionalCharges: 173.23,
        additionalChargeDescription: 'Shared charges (VATC + FC ÷ 4 rooms)',
        lateSurchargeAmount: 0,
        roomTotalAmount: 2373.23
      }
    }];

    component.onUtilityTypeChange('electricity');
    component.selectedTenant = tenant;
    component.onGenerateTenantChange();

    expect(component.electricityPreviousReading).toBe(3743);
    expect(component.electricityPreviousReadingAutoFilled).toBeTrue();

    component.openUtilityStatement(component.filteredBills[0]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Electricity Bill Statement');
    expect(fixture.nativeElement.textContent).toContain('Shared charges (VATC + FC)');
    expect(fixture.nativeElement.textContent).toContain('₱687.92');
    expect(fixture.nativeElement.textContent).toContain('₱5.00');
    expect(fixture.nativeElement.textContent).toContain('÷ 4 room(s)');
    expect(fixture.nativeElement.textContent).toContain('₱173.23');
  });

  it('allows generating water and electricity bills with surcharge and VATC/FC left blank or zero', () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.onUtilityTypeChange('water');
    component.waterTotalAmount = 450;
    component.lateSurchargeAmount = null;
    component.calculateBill();

    expect(component.canGenerateBill).toBeFalse();
    expect(component.generateBillStatusHint).toContain('Select a tenant');

    component.selectedTenant = tenant;
    expect(component.canGenerateBill).toBeTrue();
    expect(component.amount).toBe(450);

    component.lateSurchargeAmount = 0;
    component.calculateBill();
    expect(component.canGenerateBill).toBeTrue();

    component.onUtilityTypeChange('electricity');
    component.electricityPreviousReading = 3543;
    component.electricityCurrentReading = 3743;
    component.electricityRate = 11;
    component.electricityVatcAmount = null;
    component.electricityFcAmount = null;
    component.electricitySharedRoomCount = null;
    component.lateSurchargeAmount = null;
    component.calculateBill();

    expect(component.utilityValidationError).toBe('');
    expect(component.amount).toBe(2200);
    expect(component.canGenerateBill).toBeTrue();
  });

  it('allows editing unpaid bills with no pending payment submission and blocks paid or partial bills', async () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.tenantBills = [
      {
        id: 'unpaid-edit-bill',
        tenantId: tenant.id,
        category: 'Utilities',
        description: 'Water bill · Nov',
        amount: 1000,
        amountPaid: 0,
        balanceDue: 1000,
        dueDate: '2026-12-20',
        status: 'Unpaid',
        overdueSurcharge: 25
      },
      {
        id: 'partial-locked-bill',
        tenantId: tenant.id,
        category: 'Internet Fees',
        amount: 500,
        amountPaid: 100,
        balanceDue: 400,
        dueDate: '2026-12-20',
        status: 'Partially Paid'
      },
      {
        id: 'paid-locked-bill',
        tenantId: tenant.id,
        category: 'Rent',
        amount: 1200,
        amountPaid: 1200,
        balanceDue: 0,
        dueDate: '2026-12-20',
        status: 'Paid'
      }
    ];
    fixture.detectChanges();

    const unpaidRecord = component.filteredBills.find((b) => b.id === 'unpaid-edit-bill')!;
    const partialRecord = component.filteredBills.find((b) => b.id === 'partial-locked-bill')!;
    const paidRecord = component.filteredBills.find((b) => b.id === 'paid-locked-bill')!;

    expect(component.canEditBill(unpaidRecord)).toBeTrue();
    expect(component.canEditBill(partialRecord)).toBeFalse();
    expect(component.canEditBill(paidRecord)).toBeFalse();

    // Pending payment submission locks the bill from editing
    component.pendingPaymentSubmissions = [{
      id: 'sub-1',
      tenantId: tenant.id,
      tenantEmail: tenant.email,
      tenantName: tenant.name,
      roomNumber: tenant.roomNumber,
      amount: 1000,
      method: 'GCash',
      paymentDate: '2026-12-03',
      transactionReference: 'REF-1',
      proofImagePath: 'p.png',
      proofImageUrl: 'https://example.test/p.png',
      target: 'bills',
      billIds: ['unpaid-edit-bill'],
      billCategories: ['Utilities'],
      status: 'PENDING_VERIFICATION',
      submittedAt: '2026-12-03T00:00:00Z'
    }];
    expect(component.canEditBill(unpaidRecord)).toBeFalse();

    // Once no pending submission exists, admin can edit and save
    component.pendingPaymentSubmissions = [];
    component.openEditBillModal(unpaidRecord);
    expect(component.editingBill?.id).toBe('unpaid-edit-bill');

    component.editBillAmount = 850;
    component.editBillDueDate = '2026-12-25';
    component.editBillDescription = 'Water bill · corrected';
    component.editBillOverdueSurcharge = 40;
    component.editBillReason = 'Typo fix';

    authService.updateTenantBill.and.resolveTo({
      billId: 'unpaid-edit-bill',
      tenantId: tenant.id,
      balance: -850,
      amount: 850,
      balanceDue: 850,
      status: 'Unpaid'
    });

    await component.saveBillEdit();

    expect(authService.updateTenantBill).toHaveBeenCalledWith({
      billId: 'unpaid-edit-bill',
      amount: 850,
      dueDate: '2026-12-25',
      description: 'Water bill · corrected',
      overdueSurcharge: 40,
      editReason: 'Typo fix'
    });
    expect(component.editingBill).toBeNull();
    expect(tenantService.getTenantById(tenant.id)?.balance).toBe(-850);
  });

  it('opens the utility statement from an admin bill row', () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.tenantBills = [{
      id: 'utility-bill',
      tenantId: tenant.id,
      category: 'Utilities',
      amount: 100,
      amountPaid: 25,
      balanceDue: 75,
      dueDate: '2026-12-01',
      status: 'Partially Paid',
      lastPaymentDate: '2026-11-20',
      utilityDetails: {
        readingPeriodStart: '2026-10-01',
        readingPeriodEnd: '2026-10-31',
        waterUnits: 2,
        waterRate: 10,
        electricityPreviousReading: 3543,
        electricityCurrentReading: 3550,
        electricityRate: 8,
        additionalCharges: 0,
        additionalChargeDescription: '',
        lateSurchargeAmount: 0,
        roomTotalAmount: 100
      }
    }];
    fixture.detectChanges();

    const viewButton = fixture.nativeElement.querySelector(
      'button[aria-label="View utility statement"]'
    ) as HTMLButtonElement | null;
    const tableButton = fixture.nativeElement.querySelector(
      '.billing-table-scroll button'
    ) as HTMLButtonElement;
    (viewButton ?? tableButton).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Utility Bill');
    expect(fixture.nativeElement.textContent).toContain('3,543');
    expect(fixture.nativeElement.textContent).toContain('Nov 20, 2026');
  });

  it('creates a categorized additional charge and updates the tenant balance immediately', async () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.selectedTenant = tenant;
    component.billCategory = 'Internet Fees';
    component.chargeDescription = 'Monthly Wi-Fi';
    component.chargeAmount = 350;
    component.chargeDueDate = '2026-12-01';
    authService.createTenantBill.and.resolveTo({ billId: 'internet-bill', balance: -350 });

    await component.generateBill();

    expect(authService.createTenantBill).toHaveBeenCalledWith({
      tenantId: tenant.id,
      amount: 350,
      dueDate: '2026-12-01',
      category: 'Internet Fees',
      description: 'Monthly Wi-Fi',
      overdueSurcharge: 0
    });
    expect(tenantService.getTenantById(tenant.id)?.balance).toBe(-350);
  });

  it('shows recent tenant payments in the admin billing page', () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.payments$ = of([{
      id: 'payment-1',
      tenantId: tenant.id,
      tenantEmail: tenant.email,
      amount: 9000,
      method: 'GCash',
      paymentDate: '2026-11-14',
      appliedToRent: 6000,
      appliedToSecurityDeposit: 1500,
      accountCredit: 1500
    }]);
    fixture.detectChanges();

    const pageText = fixture.nativeElement.textContent as string;
    expect(pageText).toContain('Recent Payments');
    expect(pageText).toContain(tenant.name);
    expect(pageText).toContain('₱9,000.00');
    expect(pageText).toContain('Deposit ₱1,500.00');
    expect(pageText).toContain('Credit ₱1,500.00');
    const paymentRow = fixture.nativeElement.querySelector(
      '#billing-recent-payments tbody tr'
    ) as HTMLElement;
    expect(Array.from(paymentRow.querySelectorAll('td[data-label]'))
      .map((cell) => cell.getAttribute('data-label')))
      .toEqual(['Tenant', 'Amount', 'Payment Date', 'Method', 'Proof', 'Allocation']);
  });

  it('shows pending submissions separately and applies the server balance only after approval', async () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.pendingPaymentSubmissions = [{
      id: 'submission-1',
      tenantId: tenant.id,
      tenantEmail: tenant.email,
      tenantName: tenant.name,
      roomNumber: tenant.roomNumber,
      amount: 100,
      method: 'GCash',
      paymentDate: '2026-11-17',
      transactionReference: 'TX-123',
      proofImagePath: 'tenant-payment-proofs/proof.png',
      proofImageUrl: 'https://example.test/proof.png',
      target: 'bills',
      billIds: ['bill-1'],
      billCategories: ['Utilities'],
      status: 'PENDING_VERIFICATION'
    }];
    fixture.detectChanges();

    const pageText = fixture.nativeElement.textContent as string;
    expect(pageText).toContain('Pending Payment Verification');
    expect(pageText).toContain('TX-123');
    expect(pageText).toContain('Open payment screenshot');
    expect(pageText).not.toContain('submission-1');

    const proofBtn = fixture.nativeElement.querySelector(
      '#billing-pending-verification button.billing-proof-link'
    ) as HTMLButtonElement | null;
    expect(proofBtn).toBeTruthy();
    proofBtn?.click();
    fixture.detectChanges();

    const proofImg = fixture.nativeElement.querySelector('.thread-lightbox-stage img') as HTMLImageElement | null;
    expect(proofImg).toBeTruthy();
    expect(proofImg?.getAttribute('src')).toBe('https://example.test/proof.png');
    component.closePaymentProof();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.thread-lightbox')).toBeNull();
    expect(tenantService.getTenantById(tenant.id)?.balance).toBe(-125);

    await component.reviewPaymentSubmission(component.pendingPaymentSubmissions[0], 'approve');

    expect(authService.verifyTenantPaymentSubmission).toHaveBeenCalledWith({
      submissionId: 'submission-1',
      decision: 'approve'
    });
    expect(tenantService.getTenantById(tenant.id)?.balance).toBe(-25);
    component.paymentSubmissionHistory = [{
      ...component.pendingPaymentSubmissions[0],
      status: 'VERIFIED'
    }];
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Payment Submission History');
    expect(fixture.nativeElement.textContent).toContain('VERIFIED');
  });

  it('requires a rejection reason and submits it to the verification endpoint', async () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    const submission = {
      id: 'submission-reject',
      tenantId: tenant.id,
      tenantEmail: tenant.email,
      tenantName: tenant.name,
      roomNumber: tenant.roomNumber,
      amount: 100,
      method: 'Bank' as const,
      paymentDate: '2026-11-17',
      transactionReference: 'TX-456',
      proofImagePath: 'tenant-payment-proofs/proof.png',
      proofImageUrl: 'https://example.test/proof.png',
      target: 'bills' as const,
      billIds: ['bill-1'],
      billCategories: ['Utilities'],
      status: 'PENDING_VERIFICATION' as const
    };

    await component.reviewPaymentSubmission(submission, 'reject');
    expect(authService.verifyTenantPaymentSubmission).not.toHaveBeenCalled();

    component.paymentRejectionReasons[submission.id] = 'The reference does not match.';
    await component.reviewPaymentSubmission(submission, 'reject');

    expect(authService.verifyTenantPaymentSubmission).toHaveBeenCalledWith({
      submissionId: 'submission-reject',
      decision: 'reject',
      rejectionReason: 'The reference does not match.'
    });
    expect(tenantService.getTenantById(tenant.id)?.balance).toBe(-125);
    component.paymentSubmissionHistory = [{
      ...submission,
      status: 'REJECTED',
      rejectionReason: 'The reference does not match.'
    }];
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('The reference does not match.');
  });

  it('shows account-credit bill payments in recent payments', () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.payments$ = of([{
      id: 'credit-payment-1',
      tenantId: tenant.id,
      amount: 186,
      method: 'Account Credit',
      paymentDate: '2026-11-17',
      appliedToBill: 186,
      appliedToBillCategory: 'Utilities'
    }]);
    fixture.detectChanges();

    const pageText = fixture.nativeElement.textContent as string;
    expect(pageText).toContain('Account Credit');
    expect(pageText).toContain('Utilities ₱186.00');
  });

  it('shows only this tenant’s unpaid bills in the optional payment picker', () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.paymentTenant = tenant;
    component.tenantBills = [
      {
        id: 'due-bill',
        tenantId: tenant.id,
        category: 'Utilities',
        description: 'October utilities',
        amount: 100,
        amountPaid: 25,
        balanceDue: 75,
        dueDate: '2099-12-01',
        status: 'Unpaid'
      },
      {
        id: 'paid-bill',
        tenantId: tenant.id,
        category: 'Rent',
        amount: 100,
        amountPaid: 100,
        balanceDue: 0,
        dueDate: '2099-11-01',
        status: 'Paid'
      },
      {
        id: 'other-tenant-bill',
        tenantId: tenantService.getTenantsSnapshot()[0].id,
        category: 'Utilities',
        amount: 300,
        amountPaid: 0,
        balanceDue: 300,
        dueDate: '2099-10-01',
        status: 'Unpaid'
      }
    ];
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector(
      '.payment-bill-picker-trigger'
    ) as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();

    const options = fixture.nativeElement.querySelectorAll('.payment-bill-option');
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain('October utilities');
    expect(options[0].textContent).toContain('75.00');
    expect(fixture.nativeElement.textContent).toContain('Leave them unselected');

    const billCheckbox = options[0].querySelector('input[type="checkbox"]') as HTMLInputElement;
    billCheckbox.click();
    fixture.detectChanges();

    expect(component.selectedPaymentBillIds).toEqual(['due-bill']);
    expect(fixture.nativeElement.querySelector('.payment-bill-picker-trigger').textContent)
      .toContain('1 bill(s) selected');
  });

  it('updates the editable payment amount as bills are selected or unselected', async () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.paymentTenant = tenant;
    component.paymentDate = '2026-11-22';
    component.tenantBills = [
      {
        id: 'bill-one',
        tenantId: tenant.id,
        category: 'Utilities',
        amount: 100,
        amountPaid: 25,
        balanceDue: 75,
        dueDate: '2026-11-25',
        status: 'Unpaid'
      },
      {
        id: 'bill-two',
        tenantId: tenant.id,
        category: 'Internet Fees',
        amount: 25,
        amountPaid: 0,
        balanceDue: 25,
        dueDate: '2026-12-01',
        status: 'Unpaid'
      }
    ];
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.payment-bill-picker-trigger') as HTMLButtonElement).click();
    fixture.detectChanges();

    const checkboxes = fixture.nativeElement.querySelectorAll(
      '.payment-bill-option input[type="checkbox"]'
    ) as NodeListOf<HTMLInputElement>;
    checkboxes[0].click();
    fixture.detectChanges();
    expect(component.paymentAmount).toBe(75);

    checkboxes[1].click();
    fixture.detectChanges();
    expect(component.paymentAmount).toBe(100);

    checkboxes[0].click();
    fixture.detectChanges();
    expect(component.paymentAmount).toBe(25);

    const amountInput = fixture.nativeElement.querySelector(
      'input[name="paymentAmount"]'
    ) as HTMLInputElement;
    expect(amountInput.readOnly).toBeFalse();
    amountInput.value = '10';
    amountInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(component.paymentAmount).toBe(10);

    await component.recordPayment();

    expect(authService.recordTenantPayment).toHaveBeenCalledWith({
      tenantId: tenant.id,
      amount: 10,
      method: 'Cash',
      paymentDate: '2026-11-22',
      target: 'bills',
      billIds: ['bill-two']
    });
  });

  it('creates bills and records payments through trusted Firebase operations', async () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    authService.createRoomBill.and.resolveTo({
      roomNumber: '102',
      totalAmount: 300,
      billCount: 1,
      billIds: ['bill-1'],
      tenantBalances: [{ tenantId: tenant.id, balance: -300 }]
    });
    component.selectedTenant = tenant;
    component.amount = 300;
    await component.generateBill();

    expect(authService.createRoomBill).toHaveBeenCalledWith(jasmine.objectContaining({
      tenantId: tenant.id,
      totalAmount: 300
    }));
    expect(tenantService.getTenantById(tenant.id)?.balance).toBe(-300);

    component.paymentTenant = tenant;
    component.paymentAmount = 300;
    component.paymentDate = '2026-10-22';
    await component.recordPayment();

    expect(authService.recordTenantPayment).toHaveBeenCalledWith({
      tenantId: tenant.id,
      amount: 300,
      method: 'Cash',
      paymentDate: '2026-10-22',
      target: 'credit',
      billIds: []
    });
  });

  it('sends selected bill IDs when recording a payment for specific bills', async () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.paymentTenant = tenant;
    component.paymentAmount = 100;
    component.paymentDate = '2026-11-22';
    component.selectedPaymentBillIds = ['utility-bill', 'internet-bill'];

    await component.recordPayment();

    expect(authService.recordTenantPayment).toHaveBeenCalledWith({
      tenantId: tenant.id,
      amount: 100,
      method: 'Cash',
      paymentDate: '2026-11-22',
      target: 'bills',
      billIds: ['utility-bill', 'internet-bill']
    });
  });

  it('previews and creates a categorized room bill for every active shared-room tenant', async () => {
    ['one', 'two', 'three'].forEach((resident) => {
      tenantService.addTenant({
        name: `Resident ${resident}`,
        email: `${resident}@example.com`,
        phone: '',
        roomNumber: '203',
        numberOfOccupants: 1,
        roomType: 'Shared',
        leaseStartDate: '',
        leaseEndDate: '',
        rentAmount: 700,
        status: 'active',
        balance: 0
      });
    });
    component.tenants = tenantService.getTenantsSnapshot();
    component.rooms = [{
      number: 203,
      roomType: 'Shared',
      status: 'occupied',
      maxOccupancyCapacity: 4,
      currentOccupants: 3
    }];
    component.billTarget = 'room';
    component.selectedRoomNumber = '203';
    component.billCategory = 'Additional Charges';
    component.chargeDescription = 'Shared internet equipment';
    component.chargeAmount = 10;
    component.chargeDueDate = '2026-12-01';
    authService.createRoomBill.and.resolveTo({
      roomNumber: '203',
      totalAmount: 10,
      billCount: 3,
      billIds: ['bill-1', 'bill-2', 'bill-3'],
      tenantBalances: component.tenants
        .filter((tenant) => tenant.roomNumber === '203')
        .map((tenant) => ({ tenantId: tenant.id, balance: -3.33 }))
    });

    expect(component.roomBillSplitPreview.map((share) => share.amount))
      .toEqual([10, 10, 10]);

    await component.generateBill();

    expect(authService.createRoomBill).toHaveBeenCalledWith({
      roomNumber: '203',
      totalAmount: 10,
      dueDate: '2026-12-01',
      category: 'Additional Charges',
      description: 'Shared internet equipment',
      overdueSurcharge: 0
    });
  });

  it('splits metered electricity by current occupants while keeping shared water fixed per person', () => {
    tenantService.addTenant({
      name: 'Roommate One',
      email: 'one@example.com',
      phone: '',
      roomNumber: '203',
      numberOfOccupants: 1,
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 0,
      status: 'active',
      balance: 0
    });
    tenantService.addTenant({
      name: 'Roommate Two',
      email: 'two@example.com',
      phone: '',
      roomNumber: '203',
      numberOfOccupants: 2,
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 0,
      status: 'active',
      balance: 0
    });
    component.selectedTenant = tenantService.getTenantsSnapshot().find(
      (tenant) => tenant.email === 'one@example.com'
    )!;
    component.billCategory = 'Utilities';
    component.amount = 900;

    component.utilityType = 'electricity';
    expect(component.selectedRoomOccupants).toBe(3);
    expect(component.selectedTenantUtilityShare).toBe(300);

    component.utilityType = 'water';
    expect(component.selectedTenantUtilityShare).toBe(900);
  });

  it('charges Suite utilities to one tenant account instead of splitting by occupants', () => {
    component.selectedTenant = {
      ...tenantService.getTenantsSnapshot()[1],
      roomNumber: '305',
      roomType: 'Suite',
      numberOfOccupants: 4
    };
    component.amount = 900;

    expect(component.selectedRoomOccupants).toBe(0);
    expect(component.selectedTenantUtilityShare).toBe(900);
    expect(component.utilityDistributionDescription).toContain('one room-level');
  });

  it('passes a manually entered overdue surcharge when generating an eligible tenant bill', async () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.billTarget = 'tenant';
    component.selectedTenant = tenant;
    component.billCategory = 'Internet Fees';
    component.chargeAmount = 1000;
    component.chargeDescription = 'Monthly internet';
    component.chargeDueDate = '2099-12-31';
    component.overdueSurcharge = 100;

    await component.generateBill();

    expect(authService.createTenantBill).toHaveBeenCalledWith(jasmine.objectContaining({
      tenantId: tenant.id,
      amount: 1000,
      dueDate: '2099-12-31',
      category: 'Internet Fees',
      description: 'Monthly internet',
      overdueSurcharge: 100
    }));
  });

  it('passes lateSurchargeAmount as overdueSurcharge when generating a utilities bill', async () => {
    const tenant = tenantService.getTenantsSnapshot()[1];
    component.billTarget = 'tenant';
    component.selectedTenant = tenant;
    component.billCategory = 'Utilities';
    component.onUtilityTypeChange('water');
    component.waterTotalAmount = 300;
    component.utilityDueDate = '2099-12-31';
    component.utilityPeriodStart = '2026-11-01';
    component.utilityPeriodEnd = '2026-11-30';
    component.lateSurchargeAmount = 60;
    component.calculateBill();
    authService.createRoomBill.and.resolveTo({
      roomNumber: tenant.roomNumber || '102',
      totalAmount: 300,
      billCount: 1,
      billIds: ['utility-bill-1'],
      tenantBalances: [{ tenantId: tenant.id, balance: -300 }]
    });

    await component.generateBill();

    expect(authService.createRoomBill).toHaveBeenCalled();
    const payload = authService.createRoomBill.calls.mostRecent().args[0] as Record<string, unknown>;
    expect(payload['overdueSurcharge']).toBe(60);
  });

  it('does not pass an overdue surcharge when generating a penalties bill', async () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.billTarget = 'tenant';
    component.selectedTenant = tenant;
    component.billCategory = 'Penalties';
    component.chargeAmount = 500;
    component.chargeDescription = 'Late fee';
    component.chargeDueDate = '2099-12-31';
    component.overdueSurcharge = 100;

    await component.generateBill();

    expect(authService.createTenantBill).toHaveBeenCalledWith(jasmine.objectContaining({
      tenantId: tenant.id,
      amount: 500,
      category: 'Penalties',
      description: 'Late fee'
    }));
    const payload = authService.createTenantBill.calls.mostRecent().args[0] as Record<string, unknown>;
    expect(payload['overdueSurcharge']).toBeUndefined();
  });

  it('uses peso signs and clean separators instead of question-mark placeholders', () => {
    const tenant = tenantService.getTenantsSnapshot()[0];
    component.billCategory = 'Utilities';
    component.amount = 450;
    component.paymentTenant = tenant;
    component.tenantBills = [{
      id: 'bill-clean',
      tenantId: tenant.id,
      category: 'Utilities',
      description: 'Water and power',
      amount: 450,
      amountPaid: 0,
      balanceDue: 450,
      dueDate: '',
      status: 'Unpaid'
    }];
    fixture.detectChanges();

    const computedInput = fixture.nativeElement.querySelector('#computedUtilityAmount') as HTMLInputElement;
    expect(computedInput.value).toBe('₱450');

    const pickerTrigger = fixture.nativeElement.querySelector('.payment-bill-picker-trigger') as HTMLButtonElement;
    expect(pickerTrigger.textContent).not.toContain('?');
    expect(pickerTrigger.querySelector('svg')).toBeTruthy();

    pickerTrigger.click();
    fixture.detectChanges();
    const pickerOption = fixture.nativeElement.querySelector('.payment-bill-option') as HTMLElement;
    expect(pickerOption.textContent).not.toContain('?');
  });
});
