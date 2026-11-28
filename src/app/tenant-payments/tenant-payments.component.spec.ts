import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { AuthService } from '../auth.service';
import { PaymentMethodSettings, PaymentSettingsService } from '../payment-settings.service';
import { TenantPaymentProofService } from '../tenant-payment-proof.service';
import { TenantService } from '../tenant-management/tenant.service';
import { TenantPaymentsComponent } from './tenant-payments.component';

describe('TenantPaymentsComponent', () => {
  let fixture: ComponentFixture<TenantPaymentsComponent>;
  let component: TenantPaymentsComponent;
  let tenantService: TenantService;
  let payTenantBalanceSpy: jasmine.Spy;
  let submitTenantPaymentSpy: jasmine.Spy;
  let paymentProofService: jasmine.SpyObj<TenantPaymentProofService>;
  let enabledSettingsSubject: BehaviorSubject<PaymentMethodSettings[]>;

  beforeEach(async () => {
    enabledSettingsSubject = new BehaviorSubject<PaymentMethodSettings[]>([
      {
        id: 'gcash',
        enabled: true,
        accountName: 'Sample GCash Account',
        mobileNumber: '09170000000',
        instructions: 'Include your room number.',
        qrImageUrl: 'https://example.test/gcash.png'
      },
      {
        id: 'bank',
        enabled: true,
        bankName: 'Sample Bank',
        accountHolderName: 'Sample Account Holder',
        accountNumber: '0000000000',
        instructions: 'Use your room number as reference.'
      }
    ]);
    paymentProofService = jasmine.createSpyObj<TenantPaymentProofService>(
      'TenantPaymentProofService',
      ['validateFile', 'upload']
    );
    paymentProofService.upload.and.resolveTo({
      imagePath: 'tenant-payment-proofs/tenant-1/proof.png',
      imageUrl: 'https://example.test/proof.png'
    });
    await TestBed.configureTestingModule({
      imports: [TenantPaymentsComponent],
      providers: [
        AuthService,
        TenantService,
        {
          provide: PaymentSettingsService,
          useValue: { watchEnabledSettings: () => enabledSettingsSubject.asObservable() }
        },
        { provide: TenantPaymentProofService, useValue: paymentProofService }
      ]
    }).compileComponents();
    tenantService = TestBed.inject(TenantService);
    const authService = TestBed.inject(AuthService);
    const tenant = tenantService.ensureTenantProfile({
      name: 'Resident User',
      email: 'resident@example.com',
      phone: '',
      roomNumber: '101',
      leaseStartDate: '',
      leaseEndDate: '',
      rentAmount: 1200,
      status: 'active',
      balance: -180
    });
    spyOn(authService, 'getCurrentUser').and.returnValue({
      id: tenant.id,
      email: tenant.email,
      role: 'tenant',
      accountStatus: 'active',
      createdAt: '',
      updatedAt: ''
    });
    payTenantBalanceSpy = spyOn(authService, 'payTenantBalance').and.callFake(async ({ amount }) => {
      const currentBalance = tenantService.getTenantById(tenant.id)?.balance ?? 0;
      const balance = currentBalance + amount;
      return {
        balance,
        appliedToRent: Math.min(amount, Math.max(-currentBalance, 0)),
        appliedToSecurityDeposit: 0,
        accountCredit: Math.max(balance, 0)
      };
    });
    submitTenantPaymentSpy = spyOn(authService, 'submitTenantPayment').and.resolveTo({
      submissionId: 'submission-1',
      status: 'PENDING_VERIFICATION'
    });

    fixture = TestBed.createComponent(TenantPaymentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.paymentProofFile = new File(['proof'], 'proof.png', { type: 'image/png' });
    component.transactionReference = 'TX-123';
    component.payableBills = [{
      id: 'bill-1',
      amount: 180,
      amountPaid: 0,
      balanceDue: 180,
      category: 'Rent',
      dueDate: '2099-12-01',
      status: 'Unpaid'
    }];
    component.selectedBillIds = new Set(['bill-1']);
    fixture.detectChanges();
  });

  it('requires a proof photo before enabling or submitting Pay now', async () => {
    component.paymentProofFile = null;
    fixture.detectChanges();

    const submitButton = fixture.nativeElement.querySelector(
      'button[type="submit"]'
    ) as HTMLButtonElement;
    expect(submitButton.disabled).toBeTrue();

    await component.submitPayment();

    expect(component.paymentMessage).toContain('Upload at least one proof of payment photo');
    expect(paymentProofService.upload).not.toHaveBeenCalled();
    expect(payTenantBalanceSpy).not.toHaveBeenCalled();
  });

  it('submits external payment proof without changing tenant balance or bill totals', async () => {
    component.onAmountChange(100);
    const submitButton: HTMLButtonElement = fixture.nativeElement.querySelector('button[type="submit"]');
    submitButton.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(tenantService.getTenantById(component.tenantId ?? '')?.balance).toBe(-180);
    expect(component.paymentActionSucceeded).toBeTrue();
    expect(component.paymentMessage).toBe(
      'Your payment has been submitted successfully. It is currently awaiting administrator verification.'
    );
    expect(component.selectedBillsTotal).toBe(180);
    expect(component.amountDue).toBe(180);
    expect(paymentProofService.upload).toHaveBeenCalledWith(
      component.tenantId!,
      jasmine.any(File)
    );
    expect(submitTenantPaymentSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      amount: 100,
      transactionReference: 'TX-123',
      target: 'bills',
      billIds: ['bill-1'],
      proofImagePath: 'tenant-payment-proofs/tenant-1/proof.png',
      proofImageUrl: 'https://example.test/proof.png'
    }));
    expect(payTenantBalanceSpy).not.toHaveBeenCalled();
  });

  it('allows an advance payment when there is no current balance due', async () => {
    const tenantId = component.tenantId!;
    component.payableBills = [];
    component.selectedBillIds.clear();
    tenantService.updateTenant(tenantId, { balance: 0 });
    component.setPaymentTarget('credit');
    component.amount = 7500;
    fixture.detectChanges();

    expect(component.amountDue).toBe(0);
    expect((fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBeFalse();

    await component.submitPayment();

    expect(component.paymentActionSucceeded).toBeTrue();
    expect(component.paymentMessage).toContain('awaiting administrator verification');
    expect(tenantService.getTenantById(tenantId)?.balance).toBe(0);
    expect(submitTenantPaymentSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      amount: 7500,
      target: 'credit',
      billIds: []
    }));
  });

  it('allows an Account Credit bill payment without a proof photo', async () => {
    const tenantId = component.tenantId!;
    tenantService.updateTenant(tenantId, { balance: 250 });
    component.selectedMethod = 'Account Credit';
    component.amount = 100;
    component.paymentProofFile = null;
    fixture.detectChanges();

    await component.submitPayment();

    expect(component.paymentActionSucceeded).toBeTrue();
    expect(paymentProofService.upload).not.toHaveBeenCalled();
    expect(payTenantBalanceSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      amount: 100,
      method: 'Account Credit'
    }));
    expect(payTenantBalanceSpy.calls.mostRecent().args[0]).not.toEqual(
      jasmine.objectContaining({ proofImagePath: jasmine.any(String) })
    );
  });

  it('updates the suggested payment when the balance changes unless the tenant edited the amount', () => {
    const tenantId = component.tenantId!;
    component.payableBills = [];
    component.selectedBillIds.clear();
    tenantService.applyServerTenantUpdate(tenantId, { balance: -250 });
    expect(component.amount).toBe(250);

    component.onAmountChange(100);
    tenantService.applyServerTenantUpdate(tenantId, { balance: -400 });
    expect(component.amount).toBe(100);
    expect(component.amountDue).toBe(400);
  });

  it('preselects all unpaid bills and submits the selected bill ids', async () => {
    component.payableBills = [{
      id: 'bill-1',
      amount: 600,
      amountPaid: 0,
      balanceDue: 600,
      category: 'Internet Fees',
      dueDate: '2099-12-01',
      status: 'Unpaid'
    }, {
      id: 'bill-2',
      amount: 100,
      amountPaid: 25,
      balanceDue: 75,
      category: 'Utilities',
      dueDate: '2099-12-02',
      status: 'Partially Paid'
    }];
    component.selectedBillIds = new Set(['bill-1', 'bill-2']);
    component.amount = 675;

    await component.submitPayment();

    expect(submitTenantPaymentSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      amount: 675,
      target: 'bills',
      billIds: ['bill-1', 'bill-2']
    }));
  });

  it('defaults the bill dropdown to select all and supports clearing or selecting again', () => {
    component.payableBills = [{
      id: 'bill-1',
      amount: 600,
      amountPaid: 0,
      balanceDue: 600,
      category: 'Internet Fees',
      dueDate: '2099-12-01',
      status: 'Unpaid'
    }, {
      id: 'bill-2',
      amount: 100,
      amountPaid: 25,
      balanceDue: 75,
      category: 'Utilities',
      dueDate: '2099-12-02',
      status: 'Partially Paid'
    }];
    component.selectedBillIds = new Set(component.payableBills.map((bill) => bill.id));

    expect(component.billSelectionLabel).toBe('Select all');
    component.clearBillSelection();
    expect(component.billSelectionLabel).toBe('Select bills');
    component.selectAllBills();
    expect(component.billSelectionLabel).toBe('Select all');
  });

  it('tops up credit using GCash or Bank instead of selecting bills', async () => {
    component.setPaymentTarget('credit');
    component.amount = 500;
    component.selectedMethod = 'GCash';

    await component.submitPayment();

    expect(submitTenantPaymentSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      amount: 500,
      target: 'credit',
      method: 'GCash',
      billIds: []
    }));
  });

  it('blocks another external submission while a selected bill is pending verification', async () => {
    component.paymentSubmissions = [{
      id: 'pending-1',
      tenantId: component.tenantId!,
      tenantEmail: 'resident@example.com',
      tenantName: 'Resident User',
      roomNumber: '101',
      amount: 180,
      method: 'GCash',
      paymentDate: '2026-11-17',
      transactionReference: 'TX-OLD',
      proofImagePath: 'proof.png',
      proofImageUrl: 'https://example.test/proof.png',
      target: 'bills',
      billIds: ['bill-1'],
      billCategories: ['Rent'],
      status: 'PENDING_VERIFICATION'
    }];

    await component.submitPayment();

    expect(component.paymentMessage).toContain('already awaiting verification');
    expect(submitTenantPaymentSpy).not.toHaveBeenCalled();
    expect(payTenantBalanceSpy).not.toHaveBeenCalled();
  });

  it('prevents account credit from changing a bill reserved by a pending external payment', async () => {
    component.paymentSubmissions = [{
      id: 'pending-2',
      tenantId: component.tenantId!,
      tenantEmail: 'resident@example.com',
      tenantName: 'Resident User',
      roomNumber: '101',
      amount: 100,
      method: 'Bank',
      paymentDate: '2026-11-17',
      transactionReference: 'TX-OLD',
      proofImagePath: 'proof.png',
      proofImageUrl: 'https://example.test/proof.png',
      target: 'bills',
      billIds: ['bill-1'],
      billCategories: ['Rent'],
      status: 'PENDING_VERIFICATION'
    }];
    tenantService.updateTenant(component.tenantId!, { balance: 250 });
    component.selectedMethod = 'Account Credit';
    component.amount = 100;

    await component.submitPayment();

    expect(component.paymentMessage).toContain('already awaiting verification');
    expect(payTenantBalanceSpy).not.toHaveBeenCalled();
    expect(tenantService.getTenantById(component.tenantId!)?.balance).toBe(250);
  });

  it('displays saved GCash details and only offers enabled payment methods', () => {
    fixture.detectChanges();

    expect(component.paymentMethods).toEqual(['GCash', 'Bank', 'Account Credit']);
    expect(component.selectedPaymentMethodSettings?.accountName).toBe('Sample GCash Account');
    expect(fixture.nativeElement.textContent).toContain('09170000000');
    expect(fixture.nativeElement.textContent).toContain('Include your room number.');
    expect(fixture.nativeElement.querySelector('img[alt="GCash payment QR code"]')).toBeTruthy();

    enabledSettingsSubject.next([{
      id: 'gcash',
      enabled: true,
      accountName: 'Sample GCash Account',
      mobileNumber: '09170000000'
    }]);
    fixture.detectChanges();

    expect(component.paymentMethods).toEqual(['GCash', 'Account Credit']);
  });

  it('opens the payment QR image with zoom controls', () => {
    const settings = component.enabledPaymentSettings.find((item) => item.id === 'gcash')!;
    component.openPaymentQr(settings);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeTruthy();
    expect(component.qrImageDialogAlt).toBe('GCash payment QR code');
    component.zoomPaymentQr(0.25);
    expect(component.qrImageZoom).toBe(1.25);
    component.resetPaymentQrZoom();
    expect(component.qrImageZoom).toBe(1);
    component.closePaymentQr();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('does not offer disabled methods and shows a helpful message when none are configured', () => {
    enabledSettingsSubject.next([]);
    fixture.detectChanges();

    expect(component.paymentMethods).toEqual(['Account Credit']);
    expect(fixture.nativeElement.textContent).toContain(
      'The administrator has not configured GCash or Bank Transfer yet.'
    );
    component.setPaymentTarget('credit');
    expect(component.paymentMethods).toEqual([]);
    expect(component.selectedMethod).toBe('');
  });

  it('explains why GCash is absent when only Bank is enabled', () => {
    enabledSettingsSubject.next([{
      id: 'bank',
      enabled: true,
      bankName: 'Sample Bank',
      accountHolderName: 'Sample Account Holder',
      accountNumber: '0000000000'
    }]);
    fixture.detectChanges();

    expect(component.paymentMethods).toContain('Bank');
    expect(component.paymentMethods).not.toContain('GCash');
    expect(fixture.nativeElement.textContent).toContain(
      'GCash is unavailable because the administrator has not enabled or configured it.'
    );
  });

  it('keeps billing extension requests in the unified Request / Report workflow', () => {
    expect(fixture.nativeElement.textContent as string).not.toContain('Billing extension request');
  });
});
