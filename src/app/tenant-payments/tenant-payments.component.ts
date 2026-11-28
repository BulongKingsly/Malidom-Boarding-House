import {
  Component,
  DestroyRef,
  Injector,
  OnInit,
  inject,
  runInInjectionContext
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Firestore, collection, collectionData, query, where } from '@angular/fire/firestore';
import { AuthService } from '../auth.service';
import { TenantService } from '../tenant-management/tenant.service';
import { PaymentMethodSettings, PaymentSettingsService } from '../payment-settings.service';
import {
  TenantPaymentProofService,
  UploadedTenantPaymentProof
} from '../tenant-payment-proof.service';
import { PaymentSubmission } from '../payment-submission.model';
import {
  effectiveBillBalanceDue,
  effectiveBillTotalDue,
  displayedOverdueSurcharge,
  normalizeOverdueSurchargeAmount,
  getBillCategory
} from '../billing-category';

interface PayableBill {
  id: string;
  amount: number;
  amountPaid?: number;
  balanceDue?: number;
  category?: string;
  description?: string;
  dueDate: string;
  status: 'Paid' | 'Partially Paid' | 'Unpaid' | 'Overdue';
  overdueSurcharge?: number;
  overdueSurchargeApplied?: boolean;
}

@Component({
  selector: 'app-tenant-payments',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tenant-payments.component.html',
  styleUrls: ['./tenant-payments.component.css']
})
export class TenantPaymentsComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly paymentSettingsService = inject(PaymentSettingsService);
  private readonly paymentProofService = inject(TenantPaymentProofService);
  paymentMethods: string[] = [];
  selectedMethod = '';
  enabledPaymentSettings: PaymentMethodSettings[] = [];
  paymentSettingsLoaded = false;
  paymentSettingsLoadError = '';
  paymentTarget: 'bills' | 'credit' = 'bills';
  amount = 0;
  private amountManuallyEdited = false;
  paymentDate = new Date().toISOString().split('T')[0];
  transactionReference = '';
  paymentMessage = '';
  paymentActionSucceeded = false;
  paymentSubmitting = false;
  paymentProofFile: File | null = null;
  paymentProofPreviewUrl = '';
  private uploadedPaymentProof: UploadedTenantPaymentProof | null = null;
  private paymentProofInput: HTMLInputElement | null = null;
  qrImageDialogUrl = '';
  qrImageDialogAlt = 'Payment QR code';
  qrImageZoom = 1;
  tenantId: string | null = null;
  payableBills: PayableBill[] = [];
  paymentSubmissions: PaymentSubmission[] = [];
  selectedBillIds = new Set<string>();
  billDropdownOpen = false;
  private billSelectionInitialized = false;

  constructor(
    public readonly tenantService: TenantService,
    private authService: AuthService
  ) {
    const user = this.authService.getCurrentUser();
    this.tenantId = user?.id ?? null;
    this.amount = this.amountDue;
  }

  ngOnInit(): void {
    this.tenantService.tenants$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (!this.amountManuallyEdited) {
          this.amount = this.amountDue;
        }
        this.updateAvailablePaymentMethods();
      });

    this.paymentSettingsService.watchEnabledSettings()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (settings) => {
          this.enabledPaymentSettings = settings.filter((setting) =>
            setting.enabled && (setting.id === 'gcash' || setting.id === 'bank')
          );
          this.paymentSettingsLoaded = true;
          this.paymentSettingsLoadError = '';
          this.updateAvailablePaymentMethods();
        },
        error: (error) => {
          console.error('Tenant payment methods could not be loaded:', error);
          this.enabledPaymentSettings = [];
          this.paymentSettingsLoaded = true;
          this.paymentSettingsLoadError = 'Payment methods could not be loaded. Please try again later.';
          this.updateAvailablePaymentMethods();
        }
      });

    const firestore = this.firestore;
    const tenantId = this.tenantId;
    if (firestore && tenantId) {
      const { submissions$, bills$ } = runInInjectionContext(this.injector, () => ({
        submissions$: collectionData(
          query(
            collection(firestore, 'paymentSubmissions'),
            where('tenantId', '==', tenantId)
          ),
          { idField: 'id' }
        ),
        bills$: collectionData(
          query(
            collection(firestore, 'bills'),
            where('tenantId', '==', tenantId)
          ),
          { idField: 'id' }
        )
      }));

      submissions$.pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (submissions) => {
            this.paymentSubmissions = (submissions as PaymentSubmission[])
              .sort((first, second) =>
                this.submissionTimestamp(second.submittedAt) -
                this.submissionTimestamp(first.submittedAt)
              );
          },
          error: (error) => console.error('Tenant payment submissions could not be loaded:', error)
        });

      bills$.pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((bills) => {
          this.payableBills = (bills as PayableBill[])
            .filter((bill) => this.billBalance(bill) > 0)
            .sort((first, second) => first.dueDate.localeCompare(second.dueDate));
          if (!this.billSelectionInitialized) {
            this.selectedBillIds = new Set(this.payableBills.map((bill) => bill.id));
            this.billSelectionInitialized = true;
          }
          if (!this.amountManuallyEdited) {
            this.amount = this.selectedBillsTotal;
          }
        });
    }
  }

  onAmountChange(amount: number): void {
    this.amount = amount;
    this.amountManuallyEdited = true;
  }

  onPaymentProofSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.paymentProofInput = input;
    const file = input.files?.[0] ?? null;
    this.paymentMessage = '';
    this.uploadedPaymentProof = null;
    this.paymentProofFile = null;
    this.paymentProofPreviewUrl = '';
    if (!file) return;

    try {
      this.paymentProofService.validateFile(file);
    } catch (error) {
      input.value = '';
      this.paymentMessage = error instanceof Error
        ? error.message
        : 'The selected proof photo is not valid.';
      return;
    }

    this.paymentProofFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.paymentProofPreviewUrl = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.onerror = () => {
      this.paymentMessage = 'The selected proof photo could not be previewed.';
    };
    reader.readAsDataURL(file);
  }

  removePaymentProof(): void {
    if (this.paymentProofInput) this.paymentProofInput.value = '';
    this.paymentProofFile = null;
    this.paymentProofPreviewUrl = '';
    this.uploadedPaymentProof = null;
    this.paymentMessage = '';
  }

  get currentBalance(): number {
    return this.tenantId
      ? this.tenantService.getTenantById(this.tenantId)?.balance ?? 0
      : 0;
  }

  get amountDue(): number {
    return this.totalPayableBills > 0
      ? this.totalPayableBills
      : Math.max(0, -this.currentBalance);
  }

  get accountCredit(): number {
    return Math.max(0, this.currentBalance);
  }

  get gcashEnabled(): boolean {
    return this.enabledPaymentSettings.some((settings) => settings.id === 'gcash');
  }

  get requiresPaymentProof(): boolean {
    return this.selectedMethod === 'GCash' || this.selectedMethod === 'Bank';
  }

  get hasPendingPaymentForSelection(): boolean {
    const pending = this.paymentSubmissions.filter((submission) =>
      submission.status === 'PENDING_VERIFICATION'
    );
    if (this.paymentTarget === 'credit') {
      return pending.some((submission) => submission.target === 'credit');
    }
    return pending.some((submission) =>
      submission.target === 'bills' &&
      submission.billIds.some((billId) => this.selectedBillIds.has(billId))
    );
  }

  get selectedPaymentMethodSettings(): PaymentMethodSettings | null {
    const methodId = this.selectedMethod === 'GCash'
      ? 'gcash'
      : this.selectedMethod === 'Bank'
        ? 'bank'
        : null;
    return methodId
      ? this.enabledPaymentSettings.find((settings) => settings.id === methodId) ?? null
      : null;
  }

  openPaymentQr(settings: PaymentMethodSettings): void {
    if (!settings.qrImageUrl) return;
    this.qrImageDialogUrl = settings.qrImageUrl;
    this.qrImageDialogAlt = `${settings.id === 'gcash' ? 'GCash' : 'Bank'} payment QR code`;
    this.qrImageZoom = 1;
  }

  closePaymentQr(): void {
    this.qrImageDialogUrl = '';
    this.qrImageZoom = 1;
  }

  zoomPaymentQr(amount: number): void {
    this.qrImageZoom = Math.min(3, Math.max(0.5, this.qrImageZoom + amount));
  }

  resetPaymentQrZoom(): void {
    this.qrImageZoom = 1;
  }

  paymentSubmissionStatusLabel(status: PaymentSubmission['status']): string {
    return status === 'PENDING_VERIFICATION'
      ? 'PENDING VERIFICATION'
      : status;
  }

  submittedAtForDisplay(value: unknown): Date | string | number | null {
    if (value instanceof Date || typeof value === 'string' || typeof value === 'number') {
      return value;
    }
    if (value && typeof value === 'object' &&
        'toDate' in value && typeof value.toDate === 'function') {
      return value.toDate();
    }
    return null;
  }

  billOriginalAmount(bill: PayableBill): number {
    return Math.max(Number(bill.amount ?? 0), 0);
  }

  billSurcharge(bill: PayableBill): number {
    return displayedOverdueSurcharge(bill);
  }

  billTotalDue(bill: PayableBill): number {
    return effectiveBillTotalDue(bill);
  }

  billBalance(bill: PayableBill): number {
    return effectiveBillBalanceDue(bill);
  }

  billCategoryLabel(bill: PayableBill): string {
    return getBillCategory(bill.category, bill.description);
  }

  get selectedBillsTotal(): number {
    return this.payableBills
      .filter((bill) => this.selectedBillIds.has(bill.id))
      .reduce((total, bill) => total + this.billBalance(bill), 0);
  }

  get totalPayableBills(): number {
    return this.payableBills.reduce((total, bill) => total + this.billBalance(bill), 0);
  }

  get allBillsSelected(): boolean {
    return this.payableBills.length > 0 &&
      this.selectedBillIds.size === this.payableBills.length;
  }

  get billSelectionLabel(): string {
    if (this.allBillsSelected) return 'Select all';
    if (this.selectedBillIds.size === 0) return 'Select bills';
    return `${this.selectedBillIds.size} bill${this.selectedBillIds.size === 1 ? '' : 's'} selected`;
  }

  toggleBillDropdown(): void {
    this.billDropdownOpen = !this.billDropdownOpen;
  }

  selectAllBills(): void {
    this.selectedBillIds = new Set(this.payableBills.map((bill) => bill.id));
    this.amountManuallyEdited = false;
    this.amount = this.selectedBillsTotal;
  }

  clearBillSelection(): void {
    this.selectedBillIds.clear();
    this.amountManuallyEdited = false;
    this.amount = 0;
  }

  setPaymentTarget(target: 'bills' | 'credit'): void {
    this.paymentTarget = target;
    this.billDropdownOpen = false;
    this.amountManuallyEdited = false;
    this.paymentMessage = '';
    this.updateAvailablePaymentMethods();
    if (target === 'credit') {
      this.amount = 0;
    } else {
      this.amount = this.selectedBillsTotal;
    }
  }

  toggleBill(bill: PayableBill): void {
    if (this.selectedBillIds.has(bill.id)) {
      this.selectedBillIds.delete(bill.id);
    } else {
      this.selectedBillIds.add(bill.id);
    }
    this.amountManuallyEdited = false;
    this.amount = this.selectedBillsTotal;
  }

  async submitPayment(): Promise<void> {
    if (this.paymentSubmitting) return;
    this.paymentMessage = '';
    this.paymentActionSucceeded = false;

    if (!Number.isFinite(this.amount) || this.amount <= 0 || !this.paymentDate) {
      this.paymentMessage = 'Enter a valid payment amount and date.';
      return;
    }

    if (!this.tenantId) {
      this.paymentMessage = 'Unable to find a tenant account for this user.';
      return;
    }
    const submittedAmount = this.amount;
    const submittedMethod = this.selectedMethod;
    if (!this.paymentSettingsLoaded || !this.paymentMethods.includes(submittedMethod)) {
      this.paymentMessage = 'Choose a currently enabled payment method.';
      return;
    }
    const isExternalPayment = submittedMethod === 'GCash' || submittedMethod === 'Bank';
    if (isExternalPayment && this.paymentTarget === 'bills' && this.selectedBillIds.size === 0) {
      this.paymentMessage = 'Select at least one unpaid or partially paid bill.';
      return;
    }
    if (isExternalPayment && !this.transactionReference.trim()) {
      this.paymentMessage = 'Enter the transaction reference number.';
      return;
    }
    if (isExternalPayment && !this.paymentProofFile) {
      this.paymentMessage = 'Upload at least one proof of payment photo before submitting.';
      return;
    }
    if (this.paymentTarget === 'bills' && this.hasPendingPaymentForSelection) {
      this.paymentMessage = 'A payment for one or more selected bills is already awaiting verification.';
      return;
    }
    if (this.paymentTarget === 'credit' &&
        (!['GCash', 'Bank'].includes(submittedMethod))) {
      this.paymentMessage = 'Choose GCash or Bank to top up account credit.';
      return;
    }
    if (this.paymentTarget === 'bills' &&
        submittedMethod === 'Account Credit' &&
        submittedAmount > this.accountCredit) {
      this.paymentMessage = `This payment exceeds your account credit of ₱${this.accountCredit.toFixed(2)}.`;
      return;
    }

    const tenantId = this.tenantId;
    const proofFile = this.paymentProofFile;
    this.paymentSubmitting = true;
    try {
      if (submittedMethod === 'Account Credit') {
        const paymentResult = await this.authService.payTenantBalance({
          amount: submittedAmount,
          method: submittedMethod,
          paymentDate: this.paymentDate,
          target: this.paymentTarget,
          billIds: this.paymentTarget === 'bills'
            ? [...this.selectedBillIds]
            : []
        });
        this.tenantService.applyServerTenantUpdate(tenantId, {
          balance: paymentResult.balance
        });
        this.amountManuallyEdited = false;
        this.amount = this.amountDue;
        this.paymentActionSucceeded = true;
        this.paymentMessage = `Payment of ₱${submittedAmount.toLocaleString()} submitted using ${submittedMethod}.` +
          (paymentResult.accountCredit > 0
            ? ` ₱${paymentResult.accountCredit.toLocaleString()} remains as account credit.`
            : '');
      } else if (submittedMethod === 'GCash' || submittedMethod === 'Bank') {
        if (!proofFile) {
          throw new Error('Upload at least one proof of payment photo before submitting.');
        }
        const uploadedPaymentProof = this.uploadedPaymentProof ??
          await this.paymentProofService.upload(tenantId, proofFile);
        this.uploadedPaymentProof = uploadedPaymentProof;
        await this.authService.submitTenantPayment({
          amount: submittedAmount,
          method: submittedMethod,
          paymentDate: this.paymentDate,
          transactionReference: this.transactionReference.trim(),
          proofImagePath: uploadedPaymentProof.imagePath,
          proofImageUrl: uploadedPaymentProof.imageUrl,
          target: this.paymentTarget,
          billIds: this.paymentTarget === 'bills'
            ? [...this.selectedBillIds]
            : []
        });
        this.paymentActionSucceeded = true;
        this.transactionReference = '';
        this.removePaymentProof();
        this.paymentMessage =
          'Your payment has been submitted successfully. It is currently awaiting administrator verification.';
      } else {
        throw new Error('Choose a currently enabled payment method.');
      }
    } catch (error) {
      console.error('Tenant payment could not be submitted:', error);
      this.paymentMessage = (error as { message?: string }).message
        ?? 'The payment could not be submitted.';
      return;
    } finally {
      this.paymentSubmitting = false;
    }
  }

  private submissionTimestamp(value: unknown): number {
    if (value instanceof Date) return value.getTime();
    if (typeof value === 'string') return Date.parse(value) || 0;
    if (value && typeof value === 'object' &&
        'toMillis' in value && typeof value.toMillis === 'function') {
      return value.toMillis();
    }
    return 0;
  }

  private updateAvailablePaymentMethods(): void {
    const externalMethods = this.enabledPaymentSettings.map((settings) =>
      settings.id === 'gcash' ? 'GCash' : 'Bank'
    );
    this.paymentMethods = this.paymentTarget === 'bills'
      ? [...externalMethods, 'Account Credit']
      : externalMethods;
    if (!this.paymentMethods.includes(this.selectedMethod)) {
      this.selectedMethod = externalMethods[0] ??
        (this.paymentTarget === 'bills' && this.accountCredit > 0 ? 'Account Credit' : '');
    }
  }
}
