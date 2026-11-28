import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthService } from '../auth.service';
import { TenantService } from '../tenant-management/tenant.service';
import { TenantBillingComponent } from './tenant-billing.component';

describe('TenantBillingComponent category filter', () => {
  let fixture: ComponentFixture<TenantBillingComponent>;
  let component: TenantBillingComponent;
  let tenantService: jasmine.SpyObj<TenantService>;

  beforeEach(async () => {
    tenantService = jasmine.createSpyObj<TenantService>(
      'TenantService',
      ['calculateRentStatus']
    );
    await TestBed.configureTestingModule({
      imports: [TenantBillingComponent],
      providers: [{
        provide: AuthService,
        useValue: { getCurrentUser: () => null }
      }, {
        provide: TenantService,
        useValue: tenantService
      }]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantBillingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.bills = [
      {
        id: 'rent-1',
        category: 'Rent',
        description: '1 month advance rent',
        amount: 6000,
        amountPaid: 0,
        balanceDue: 6000,
        dueDate: '2026-12-01',
        status: 'Unpaid'
      },
      {
        id: 'utilities-1',
        description: 'Utilities · Room 2',
        amount: 186,
        amountPaid: 0,
        balanceDue: 186,
        dueDate: '2026-12-01',
        status: 'Unpaid'
      }
    ];
  });

  it('filters bills by the saved or inferred category and keeps all categories as the default', () => {
    expect(component.filteredBills.length).toBe(2);

    component.categoryFilter = 'Rent';
    expect(component.filteredBills.map((bill) => bill.id)).toEqual(['rent-1']);

    component.categoryFilter = 'Utilities';
    expect(component.filteredBills.map((bill) => bill.id)).toEqual(['utilities-1']);
  });

  it('keeps bill history labels and financial values available for responsive cards', () => {
    component.bills = [{
      id: 'overdue-rent',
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
      '.billing-table tbody tr'
    ) as HTMLElement;
    const labels = Array.from(row.querySelectorAll('td[data-label]'))
      .map((cell) => cell.getAttribute('data-label'));

    expect(labels).toEqual([
      'Bill',
      'Due Date',
      'Original Bill',
      'Overdue Surcharge',
      'Total Due',
      'Amount Paid',
      'Balance',
      'Status',
      'Action'
    ]);
    const billNameLink = row.querySelector(
      'app-bill-description .description-trigger'
    ) as HTMLButtonElement;
    expect(billNameLink.textContent?.trim()).toBe('Rent');
    expect(row.querySelectorAll('app-bill-description .description-trigger').length).toBe(1);
    expect(row.querySelector('.font-medium.text-gray-900')).toBeNull();
    expect(row.textContent).toContain('₱1,000.00');
    expect(row.textContent).toContain('₱25.00');
    expect(row.textContent).toContain('₱1,025.00');
    expect(row.textContent).toContain('₱200.00');
    expect(row.textContent).toContain('₱800.00');
  });

  it('uses the live bill due date in the tenant bill history', () => {
    component.bills = [{
      id: 'penalty-bill',
      category: 'Penalties',
      amount: 65,
      amountPaid: 0,
      balanceDue: 65,
      dueDate: '2026-12-03',
      status: 'Unpaid'
    }];

    expect(component.filteredBills[0].dueDate).toBe('2026-12-03');
  });

  it('lets a tenant open and print the saved utility statement details', () => {
    component.bills = [{
      id: 'utility-12345678',
      tenantName: 'Current Tenant',
      roomNumber: '1',
      description: 'Utilities · 2026-10-01 to 2026-10-31',
      category: 'Utilities',
      amount: 100,
      amountPaid: 25,
      balanceDue: 75,
      dueDate: '2026-12-01',
      status: 'Unpaid',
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
    tenantService.calculateRentStatus.and.returnValue('Partially Paid');
    fixture.detectChanges();

    const viewButton = fixture.nativeElement.querySelector(
      'button[aria-label="View utility statement"]'
    ) as HTMLButtonElement;
    viewButton.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Utility Bill');
    expect(fixture.nativeElement.textContent).toContain('Current Tenant');
    expect(fixture.nativeElement.textContent).toContain('3,543');
    expect(fixture.nativeElement.textContent).toContain('Partially Paid');
    expect(fixture.nativeElement.textContent).toContain('Nov 20, 2026');
  });

  it('filters bills by status and combines the status and category filters', () => {
    component.bills = [
      {
        id: 'partial-utilities',
        category: 'Utilities',
        amount: 100,
        amountPaid: 25,
        balanceDue: 75,
        dueDate: '2099-12-01',
        status: 'Unpaid'
      },
      {
        id: 'unpaid-rent',
        category: 'Rent',
        amount: 100,
        amountPaid: 0,
        balanceDue: 100,
        dueDate: '2099-12-01',
        status: 'Unpaid'
      }
    ];
    tenantService.calculateRentStatus.and.callFake(({ paidAmount }) =>
      paidAmount > 0 ? 'Partially Paid' : 'Unpaid'
    );

    component.statusFilter = 'Partially Paid';
    expect(component.filteredBills.map((bill) => bill.id)).toEqual(['partial-utilities']);

    component.categoryFilter = 'Rent';
    expect(component.filteredBills).toEqual([]);
  });

  it('orders bills by posting date with the newest first', () => {
    component.bills = [
      {
        id: 'later-posted',
        category: 'Rent',
        amount: 100,
        amountPaid: 0,
        balanceDue: 100,
        dueDate: '2026-11-15',
        status: 'Unpaid',
        createdAt: '2026-11-12T10:00:00.000Z'
      },
      {
        id: 'earlier-posted',
        category: 'Utilities',
        amount: 50,
        amountPaid: 0,
        balanceDue: 50,
        dueDate: '2026-12-01',
        status: 'Unpaid',
        createdAt: '2026-11-10T10:00:00.000Z'
      }
    ];

    expect(component.filteredBills.map((bill) => bill.id))
      .toEqual(['later-posted', 'earlier-posted']);
  });

  it('displays overdue when a bill has a remaining balance past its due date', () => {
    const bill = {
      id: 'overdue',
      amount: 100,
      amountPaid: 25,
      balanceDue: 75,
      dueDate: '2026-01-01',
      status: 'Unpaid' as const
    };

    expect(component.billStatus(bill)).toBe('Overdue');
  });

  it('displays partially paid when a partial payment leaves a balance due', () => {
    component.bills = [{
      id: 'partially-paid',
      amount: 6000,
      amountPaid: 5750,
      balanceDue: 250,
      dueDate: '2099-12-02',
      status: 'Unpaid'
    }];
    tenantService.calculateRentStatus.and.returnValue('Partially Paid');

    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector('.status') as HTMLElement;
    expect(status.textContent?.trim()).toBe('Partially Paid');
    expect(status.classList).toContain('partially-paid');
  });
});
