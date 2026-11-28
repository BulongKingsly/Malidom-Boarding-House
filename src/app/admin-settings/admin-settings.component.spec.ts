import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminSettingsComponent } from './admin-settings.component';
import { PaymentMethodSettings, PaymentSettingsService } from '../payment-settings.service';

describe('AdminSettingsComponent', () => {
  let fixture: ComponentFixture<AdminSettingsComponent>;
  let component: AdminSettingsComponent;
  let paymentSettingsService: jasmine.SpyObj<PaymentSettingsService>;

  beforeEach(async () => {
    paymentSettingsService = jasmine.createSpyObj<PaymentSettingsService>(
      'PaymentSettingsService',
      ['loadAdminSettings', 'saveMethod', 'validateQrImageFile']
    );
    paymentSettingsService.loadAdminSettings.and.resolveTo({});
    paymentSettingsService.saveMethod.and.resolveTo({
      id: 'gcash',
      enabled: true,
      accountName: 'Sample Account',
      mobileNumber: '09170000000',
      instructions: '',
      qrImageUrl: null,
      qrImagePath: null
    });

    await TestBed.configureTestingModule({
      imports: [AdminSettingsComponent],
      providers: [{ provide: PaymentSettingsService, useValue: paymentSettingsService }]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminSettingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('shows the payment settings category and both payment methods', async () => {
    await component.loadPaymentSettings();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Payment Methods & Account Settings');
    expect(text).toContain('GCash');
    expect(text).toContain('Bank Transfer');
    expect(fixture.nativeElement.querySelectorAll('.payment-settings-method').length).toBe(2);
  });

  it('loads the existing payment documents and QR previews', async () => {
    const gcash: PaymentMethodSettings = {
      id: 'gcash',
      enabled: true,
      accountName: 'Sample GCash Account',
      mobileNumber: '09170000000',
      instructions: 'Include your room number.',
      qrImageUrl: 'https://example.test/gcash.png',
      qrImagePath: 'payment-methods/gcash/current.png'
    };
    const bank: PaymentMethodSettings = {
      id: 'bank',
      enabled: true,
      bankName: 'Sample Bank',
      accountHolderName: 'Sample Holder',
      accountNumber: '123456789',
      instructions: 'Use your room number as reference.',
      qrImageUrl: 'https://example.test/bank.png',
      qrImagePath: 'payment-methods/bank/current.png'
    };
    paymentSettingsService.loadAdminSettings.and.resolveTo({ gcash, bank });

    await component.loadPaymentSettings();
    fixture.detectChanges();

    expect(component.gcashSettings.accountName).toBe('Sample GCash Account');
    expect(component.gcashQrPreviewUrl).toBe('https://example.test/gcash.png');
    expect(
      (fixture.nativeElement.querySelector(
        'img[alt="GCash QR code preview"]'
      ) as HTMLImageElement).src
    ).toBe('https://example.test/gcash.png');
    expect(component.bankSettings.bankName).toBe('Sample Bank');
    expect(component.bankQrPreviewUrl).toBe('https://example.test/bank.png');
  });

  it('saves each method through the existing payment settings service', async () => {
    component.gcashSettings = {
      enabled: true,
      accountName: 'GCash Name',
      mobileNumber: '09170000000',
      instructions: 'GCash instructions'
    };
    component.bankSettings = {
      enabled: false,
      bankName: 'Bank Name',
      accountHolderName: 'Account Holder',
      accountNumber: '123456789',
      instructions: 'Bank instructions'
    };

    await component.saveGcashSettings();
    await component.saveBankSettings();

    expect(paymentSettingsService.saveMethod).toHaveBeenCalledWith(
      'gcash',
      component.gcashSettings,
      null,
      false
    );
    expect(paymentSettingsService.saveMethod).toHaveBeenCalledWith(
      'bank',
      component.bankSettings,
      null,
      false
    );
  });

  it('passes QR replacements and removals to the existing settings service', async () => {
    const replacement = new File(['new qr'], 'gcash.png', { type: 'image/png' });
    component.gcashQrFile = replacement;
    component.gcashQrPreviewUrl = 'data:image/png;base64,bmV3IHFy';
    paymentSettingsService.saveMethod.and.resolveTo({
      id: 'gcash',
      enabled: true,
      accountName: 'GCash Name',
      mobileNumber: '09170000000',
      instructions: '',
      qrImageUrl: 'https://example.test/new-gcash.png',
      qrImagePath: 'payment-methods/gcash/new.png'
    });

    await component.saveGcashSettings();

    expect(paymentSettingsService.saveMethod).toHaveBeenCalledWith(
      'gcash',
      component.gcashSettings,
      replacement,
      false
    );
    expect(component.gcashQrPreviewUrl).toBe('https://example.test/new-gcash.png');

    component.bankQrPreviewUrl = 'https://example.test/bank.png';
    component.removeBankQrImage();
    await component.saveBankSettings();

    expect(paymentSettingsService.saveMethod).toHaveBeenCalledWith(
      'bank',
      component.bankSettings,
      null,
      true
    );
  });

  it('keeps saves disabled after a load failure until settings load successfully', async () => {
    spyOn(console, 'error');
    paymentSettingsService.loadAdminSettings.and.rejectWith(new Error('Load failed'));

    await component.loadPaymentSettings();
    await component.saveGcashSettings();
    expect(component.paymentSettingsLoadFailed).toBeTrue();
    expect(paymentSettingsService.saveMethod).not.toHaveBeenCalled();

    paymentSettingsService.loadAdminSettings.and.resolveTo({});
    await component.loadPaymentSettings();
    await component.saveGcashSettings();
    expect(component.paymentSettingsLoadFailed).toBeFalse();
    expect(paymentSettingsService.saveMethod).toHaveBeenCalled();
  });
});
