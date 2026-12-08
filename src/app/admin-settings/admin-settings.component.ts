import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Firestore, doc, updateDoc } from '@angular/fire/firestore';
import { FirebaseError } from '@angular/fire/app';
import { AuthService } from '../auth.service';
import { AppFontScale, AppTheme, UiPreferencesService } from '../ui-preferences.service';
import {
  MAX_PAYMENT_QR_IMAGE_SIZE,
  PaymentMethodId,
  PaymentMethodSettings,
  PaymentSettingsInput,
  PaymentSettingsService
} from '../payment-settings.service';

interface GCashSettingsForm {
  enabled: boolean;
  accountName: string;
  mobileNumber: string;
  instructions: string;
}

interface BankSettingsForm {
  enabled: boolean;
  bankName: string;
  accountHolderName: string;
  accountNumber: string;
  instructions: string;
}

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-settings.component.html',
  styleUrls: ['./admin-settings.component.css']
})
export class AdminSettingsComponent implements OnInit {
  readonly maxPaymentQrImageSize = MAX_PAYMENT_QR_IMAGE_SIZE;

  settings = [
    { label: 'Notifications', value: 'Enabled' },
    { label: 'Auto-logout', value: '30 minutes' }
  ];

  gcashSettings: GCashSettingsForm = {
    enabled: false,
    accountName: '',
    mobileNumber: '',
    instructions: ''
  };
  bankSettings: BankSettingsForm = {
    enabled: false,
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
    instructions: ''
  };
  gcashQrFile: File | null = null;
  bankQrFile: File | null = null;
  gcashQrPreviewUrl = '';
  bankQrPreviewUrl = '';
  gcashQrRemoved = false;
  bankQrRemoved = false;
  paymentSettingsLoaded = false;
  paymentSettingsLoading = true;
  paymentSettingsSaving = false;
  paymentSettingsLoadFailed = false;
  paymentSettingsMessage = '';
  paymentSettingsError = false;
  adminSmsPhone = '';
  adminSmsPhoneSaving = false;
  adminSmsPhoneMessage = '';
  adminSmsPhoneError = false;

  readonly uiPreferences = inject(UiPreferencesService);
  private readonly paymentSettingsService = inject(PaymentSettingsService);

  setTheme(theme: AppTheme): void {
    this.uiPreferences.setTheme(theme);
  }

  setFontScale(scale: AppFontScale): void {
    this.uiPreferences.setFontScale(scale);
  }
  private readonly authService = inject(AuthService, { optional: true });
  private readonly firestore = inject(Firestore, { optional: true });

  ngOnInit(): void {
    void this.loadPaymentSettings();
    void this.loadAdminSmsPhone();
  }

  async loadAdminSmsPhone(): Promise<void> {
    const user = await this.authService?.getCurrentUserWhenReady();
    this.adminSmsPhone = user?.role === 'admin' ? user.phone ?? '' : '';
  }

  async saveAdminSmsPhone(): Promise<void> {
    const user = await this.authService?.getCurrentUserWhenReady();
    const phone = this.adminSmsPhone.trim();
    const normalized = phone.replace(/\D/g, '');
    if (!user || user.role !== 'admin' || user.accountStatus !== 'active' || !this.authService) {
      this.adminSmsPhoneError = true;
      this.adminSmsPhoneMessage = 'An active administrator profile is required to save this number.';
      return;
    }
    if (phone && !/^(09\d{9}|639\d{9})$/.test(normalized)) {
      this.adminSmsPhoneError = true;
      this.adminSmsPhoneMessage = 'Enter a valid Philippine mobile number, such as 09XXXXXXXXX or +639XXXXXXXXX.';
      return;
    }

    this.adminSmsPhoneSaving = true;
    this.adminSmsPhoneMessage = '';
    try {
      let savedPhone = phone;
      try {
        savedPhone = await this.authService.updateAdminSmsPhone(phone);
      } catch (error) {
        if (!this.shouldFallbackToDirectAdminPhoneSave(error) || !this.firestore) {
          throw error;
        }
        await updateDoc(doc(this.firestore, 'users', user.id), {
          phone,
          updatedAt: new Date().toISOString()
        });
      }

      this.adminSmsPhone = savedPhone;
      this.adminSmsPhoneError = false;
      this.adminSmsPhoneMessage = savedPhone
        ? 'Admin SMS alert number saved.'
        : 'Admin SMS alerts are disabled for your account.';
    } catch (error) {
      console.error('Admin SMS alert number could not be saved:', error);
      this.adminSmsPhoneError = true;
      const detail = this.getAdminSmsSaveErrorMessage(error);
      this.adminSmsPhoneMessage = detail
        ? `Admin SMS alert number could not be saved. ${detail}`
        : 'Admin SMS alert number could not be saved. Please try again.';
    } finally {
      this.adminSmsPhoneSaving = false;
    }
  }

  private shouldFallbackToDirectAdminPhoneSave(error: unknown): boolean {
    const code = error instanceof FirebaseError ? error.code : '';
    return code === 'functions/not-found'
      || code === 'functions/unimplemented'
      || code === 'functions/unavailable'
      || code === 'functions/internal';
  }

  private getAdminSmsSaveErrorMessage(error: unknown): string {
    if (error instanceof FirebaseError && error.code === 'permission-denied') {
      return 'The current account or deployed Firebase rules do not allow this update. Deploy the latest Cloud Functions and Firestore rules, then sign in again if needed.';
    }
    if (error instanceof FirebaseError && error.code === 'functions/internal') {
      return 'The server could not complete the update. Deploy the latest Cloud Functions and try again.';
    }
    if (error instanceof Error && error.message.trim()) {
      return error.message.trim();
    }
    return '';
  }

  async loadPaymentSettings(): Promise<void> {
    this.paymentSettingsLoading = true;
    try {
      const settings = await this.paymentSettingsService.loadAdminSettings();
      this.applyGcashSettings(settings.gcash);
      this.applyBankSettings(settings.bank);
      this.paymentSettingsLoadFailed = false;
      this.paymentSettingsError = false;
      this.paymentSettingsMessage = '';
    } catch (error) {
      console.error('Payment settings could not be loaded:', error);
      this.paymentSettingsLoadFailed = true;
      this.paymentSettingsError = true;
      this.paymentSettingsMessage = error instanceof Error
        ? error.message
        : 'Payment settings could not be loaded.';
    } finally {
      this.paymentSettingsLoading = false;
      this.paymentSettingsLoaded = true;
    }
  }

  onGcashQrSelected(event: Event): void {
    this.readSelectedQrImage('gcash', event);
  }

  onBankQrSelected(event: Event): void {
    this.readSelectedQrImage('bank', event);
  }

  removeGcashQrImage(): void {
    this.gcashQrFile = null;
    this.gcashQrPreviewUrl = '';
    this.gcashQrRemoved = true;
  }

  removeBankQrImage(): void {
    this.bankQrFile = null;
    this.bankQrPreviewUrl = '';
    this.bankQrRemoved = true;
  }

  async saveGcashSettings(): Promise<void> {
    await this.savePaymentMethod('gcash', this.gcashSettings, this.gcashQrFile, this.gcashQrRemoved);
  }

  async saveBankSettings(): Promise<void> {
    await this.savePaymentMethod('bank', this.bankSettings, this.bankQrFile, this.bankQrRemoved);
  }

  private async savePaymentMethod(
    method: PaymentMethodId,
    input: PaymentSettingsInput,
    imageFile: File | null,
    removeImage: boolean
  ): Promise<void> {
    if (!this.paymentSettingsLoaded || this.paymentSettingsLoading ||
        this.paymentSettingsLoadFailed || this.paymentSettingsSaving) return;
    this.paymentSettingsSaving = true;
    this.paymentSettingsMessage = '';
    try {
      const saved = await this.paymentSettingsService.saveMethod(
        method,
        input,
        imageFile,
        removeImage
      );
      if (method === 'gcash') {
        this.gcashQrFile = null;
        this.gcashQrRemoved = false;
        this.gcashQrPreviewUrl = saved.qrImageUrl ?? '';
      } else {
        this.bankQrFile = null;
        this.bankQrRemoved = false;
        this.bankQrPreviewUrl = saved.qrImageUrl ?? '';
      }
      this.paymentSettingsError = false;
      this.paymentSettingsMessage = `${method === 'gcash' ? 'GCash' : 'Bank Transfer'} settings saved.`;
    } catch (error) {
      console.error(`${method} payment settings could not be saved:`, error);
      this.paymentSettingsError = true;
      this.paymentSettingsMessage = error instanceof Error
        ? error.message
        : 'Payment settings could not be saved. Please try again.';
    } finally {
      this.paymentSettingsSaving = false;
    }
  }

  private applyGcashSettings(settings?: PaymentMethodSettings): void {
    this.gcashSettings = {
      enabled: settings?.enabled ?? false,
      accountName: settings?.accountName ?? '',
      mobileNumber: settings?.mobileNumber ?? '',
      instructions: settings?.instructions ?? ''
    };
    this.gcashQrPreviewUrl = settings?.qrImageUrl ?? '';
    this.gcashQrFile = null;
    this.gcashQrRemoved = false;
  }

  private applyBankSettings(settings?: PaymentMethodSettings): void {
    this.bankSettings = {
      enabled: settings?.enabled ?? false,
      bankName: settings?.bankName ?? '',
      accountHolderName: settings?.accountHolderName ?? '',
      accountNumber: settings?.accountNumber ?? '',
      instructions: settings?.instructions ?? ''
    };
    this.bankQrPreviewUrl = settings?.qrImageUrl ?? '';
    this.bankQrFile = null;
    this.bankQrRemoved = false;
  }

  private readSelectedQrImage(method: PaymentMethodId, event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.files?.length) return;
    const file = input.files[0];
    try {
      this.paymentSettingsService.validateQrImageFile(file);
    } catch (error) {
      this.paymentSettingsError = true;
      this.paymentSettingsMessage = error instanceof Error
        ? error.message
        : 'Choose a valid QR code image.';
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      this.paymentSettingsError = true;
      this.paymentSettingsMessage = 'The selected QR image could not be previewed.';
      input.value = '';
    };
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        this.paymentSettingsError = true;
        this.paymentSettingsMessage = 'The selected QR image could not be previewed.';
        input.value = '';
        return;
      }
      if (method === 'gcash') {
        this.gcashQrFile = file;
        this.gcashQrPreviewUrl = reader.result;
        this.gcashQrRemoved = false;
      } else {
        this.bankQrFile = file;
        this.bankQrPreviewUrl = reader.result;
        this.bankQrRemoved = false;
      }
      this.paymentSettingsError = false;
      this.paymentSettingsMessage = '';
    };
    reader.readAsDataURL(file);
  }

}
