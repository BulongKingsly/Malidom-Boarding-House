import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  OnInit,
  signal,
  ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import {
  Firestore,
  collection,
  collectionData,
  limit,
  orderBy,
  query,
  where
} from '@angular/fire/firestore';
import { Observable, of } from 'rxjs';
import { AuthService } from '../auth.service';
import {
  ADMIN_BILL_CATEGORIES,
  BILL_CATEGORIES,
  BillCategory,
  BillDescriptionPopup,
  displayedOverdueSurcharge,
  effectiveBillBalanceDue,
  effectiveBillTotalDue,
  getBillDescriptionPopup,
  getBillCategory,
  getBillPostedTimestamp,
  isDateAfterDueDate,
  isOverdueSurchargeEligibleCategory,
  normalizeOverdueSurchargeAmount,
  shouldApplyOverdueSurcharge
} from '../billing-category';
import { Room, Tenant, TenantService } from '../tenant-management/tenant.service';
import { UtilityBillStatementComponent } from '../utility-bill-statement.component';
import { UtilityBillDetails, UtilityBillStatementData, UtilityBillType } from '../utility-bill.model';
import { PaymentSubmission } from '../payment-submission.model';

interface BillRecord {
  id: string;
  tenantId: string;
  name: string;
  room: string;
  category: BillCategory;
  description: string;
  amount: number;
  amountPaid: number;
  balanceDue: number;
  dueDate: string;
  status: BillStatus;
  lastPaymentDate?: string;
  createdAt?: unknown;
  utilityDetails?: UtilityBillDetails;
  overdueSurcharge?: number;
  overdueSurchargeApplied?: boolean;
}

type BillStatus = 'Paid' | 'Partially Paid' | 'Unpaid' | 'Overdue';

interface TenantBillRecord {
  id: string;
  tenantId: string;
  tenantName?: string;
  roomNumber?: string;
  amount?: number;
  amountPaid?: number;
  balanceDue?: number;
  status?: string;
  dueDate?: string;
  category?: string;
  description?: string;
  createdAt?: unknown;
  lastPaymentDate?: string;
  utilityDetails?: UtilityBillDetails;
  overdueSurcharge?: number;
  overdueSurchargeApplied?: boolean;
}

interface PaymentRecord {
  id: string;
  tenantId: string;
  tenantEmail?: string;
  amount: number;
  method: string;
  paymentDate: string;
  proofImageUrl?: string;
  appliedToRent?: number;
  appliedToSecurityDeposit?: number;
  appliedToBill?: number;
  appliedToBillCategory?: string;
  accountCredit?: number;
}

interface PaymentProofPreview {
  url: string;
  title: string;
  subtitle?: string;
}

interface SharedRoomBillOption {
  roomNumber: string;
  tenants: Tenant[];
  totalOccupants: number;
}

interface RoomBillSplitPreview {
  tenant: Tenant;
  amount: number;
}

@Component({
  selector: 'app-billing-management',
  standalone: true,
  imports: [CommonModule, FormsModule, UtilityBillStatementComponent],
  templateUrl: './billing-management.component.html',
  styleUrls: ['./billing-management.component.css']
})
export class BillingManagementComponent implements OnInit, AfterViewInit {

  tenants: Tenant[] = [];
  readonly Math = Math;
  readonly activeBillDescription = signal<BillDescriptionPopup | null>(null);
  readonly activeUtilityBill = signal<UtilityBillStatementData | null>(null);
  readonly activePaymentProof = signal<PaymentProofPreview | null>(null);

  @ViewChild('adminBillDescriptionDialog', { static: true })
  private adminBillDescriptionDialog!: ElementRef<HTMLDialogElement>;

  // Generate Bill
  billTarget: 'tenant' | 'room' = 'tenant';
  selectedTenant: Tenant | null = null;
  selectedRoomNumber: string | null = null;
  rooms: Room[] = [];
  readonly billCategories = ADMIN_BILL_CATEGORIES;
  billCategory: Exclude<BillCategory, 'Rent'> = 'Utilities';
  chargeDescription = '';
  chargeAmount: number | null = null;
  chargeDueDate = this.getDefaultDueDate();
  overdueSurcharge: number | null = 0;
  utilityType: UtilityBillType = 'water';
  utilityPeriodStart = this.getDefaultUtilityPeriodStart();
  utilityPeriodEnd = this.getTodayDate();
  utilityDueDate = this.getDefaultDueDate();
  waterTotalAmount: number | null = null;
  electricityPreviousReading: number | null = 0;
  electricityCurrentReading: number | null = 0;
  electricityRate: number | null = 11;
  electricityVatcAmount: number | null = 0;
  electricityFcAmount: number | null = 0;
  electricitySharedRoomCount: number | null = 4;
  electricitySharedRoomCountTouched = false;
  electricityPreviousReadingAutoFilled = false;
  electricityPreviousReadingSourceRoom = '';
  electricityCyclePreserved = false;
  lateSurchargeAmount: number | null = 0;
  utilityValidationError = '';
  amount: number = 0;

  // Record Payment
  paymentTenant: Tenant | null = null;
  paymentAmount: number | null = null;
  paymentMethod: string = 'Cash';
  paymentDate: string = new Date().toISOString().split('T')[0];
  paymentMethods: string[] = ['Cash', 'GCash', 'Bank'];
  selectedPaymentBillIds: string[] = [];
  paymentBillsOpen = false;

  // Table
  searchQuery: string = '';
  statusFilter: 'All' | BillStatus = 'All';
  readonly billStatuses: readonly BillStatus[] = ['Paid', 'Partially Paid', 'Unpaid', 'Overdue'];
  categoryFilter: 'All' | BillCategory = 'All';
  readonly billFilterCategories = BILL_CATEGORIES;
  tenantBills: TenantBillRecord[] = [];
  payments$: Observable<PaymentRecord[]>;
  pendingPaymentSubmissions: PaymentSubmission[] = [];
  paymentSubmissionHistory: PaymentSubmission[] = [];
  paymentSubmissionLoadError = '';
  paymentSubmissionHistoryLoadError = '';
  paymentReviewingId: string | null = null;
  paymentRejectionReasons: Record<string, string> = {};

  // Edit Bill Modal
  editingBill: BillRecord | null = null;
  editBillAmount: number | null = null;
  editBillDueDate = '';
  editBillDescription = '';
  editBillOverdueSurcharge: number | null = 0;
  editBillReason = '';
  editBillError = '';
  savingBillEdit = false;

  // Toast
  showToast: boolean = false;
  toastMessage: string = '';
  toastIsError: boolean = false;
  private toastTimerId: ReturnType<typeof setTimeout> | null = null;

  private readonly firestore = inject(Firestore, { optional: true });
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly tenantBills$: Observable<TenantBillRecord[]>;
  private pendingBillingFragment: string | null = null;

  constructor(
    private tenantService: TenantService,
    private authService: AuthService
  ) {
    this.payments$ = this.firestore
      ? collectionData(
        query(
          collection(this.firestore, 'payments'),
          orderBy('paymentDate', 'desc'),
          limit(20)
        ),
        { idField: 'id' }
      ) as Observable<PaymentRecord[]>
      : of([]);
    this.tenantBills$ = this.firestore
      ? collectionData(
        collection(this.firestore, 'bills'),
        { idField: 'id' }
      ) as Observable<TenantBillRecord[]>
      : of([]);
  }

  ngOnInit(): void {
    this.route.fragment
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((fragment) => {
        if (!fragment) return;
        this.pendingBillingFragment = fragment;
        setTimeout(() => this.scrollToBillingSection(fragment), 0);
      });
    this.tenantService.tenants$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(tenants => {
        this.tenants = tenants;
        if (!this.electricitySharedRoomCountTouched) {
          this.electricitySharedRoomCount = this.defaultSharedElectricityRoomCount;
          if (this.isUtilityBill && this.utilityType === 'electricity') {
            this.calculateBill();
          }
        }
      });
    this.tenantService.rooms$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(rooms => this.rooms = rooms);
    this.tenantBills$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(bills => this.tenantBills = bills);
    if (this.firestore) {
      collectionData(
        query(
          collection(this.firestore, 'paymentSubmissions'),
          where('status', '==', 'PENDING_VERIFICATION')
        ),
        { idField: 'id' }
      ).pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (submissions) => {
            this.pendingPaymentSubmissions = (submissions as PaymentSubmission[])
              .sort((first, second) =>
                this.submissionTimestamp(second.submittedAt) -
                this.submissionTimestamp(first.submittedAt)
              );
            this.paymentSubmissionLoadError = '';
          },
          error: (error) => {
            console.error('Pending payment submissions could not be loaded:', error);
            this.paymentSubmissionLoadError = 'Pending payment submissions could not be loaded.';
          }
        });
      collectionData(
        query(
          collection(this.firestore, 'paymentSubmissions'),
          orderBy('submittedAt', 'desc'),
          limit(100)
        ),
        { idField: 'id' }
      ).pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (submissions) => {
            this.paymentSubmissionHistory = (submissions as PaymentSubmission[])
              .filter((submission) => submission.status !== 'PENDING_VERIFICATION');
            this.paymentSubmissionHistoryLoadError = '';
          },
          error: (error) => {
            console.error('Payment submission history could not be loaded:', error);
            this.paymentSubmissionHistoryLoadError = 'Payment submission history could not be loaded.';
          }
        });
    }
  }

  ngAfterViewInit(): void {
    if (this.pendingBillingFragment) {
      setTimeout(() => this.scrollToBillingSection(this.pendingBillingFragment as string), 0);
    }
  }

  private scrollToBillingSection(sectionId: string): void {
    const section = document.getElementById(sectionId);
    if (!section) return;
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  get filteredBills(): BillRecord[] {
    const search = this.searchQuery.trim().toLowerCase();

    return [...this.tenantBills]
      .sort((first, second) =>
        getBillPostedTimestamp(second.createdAt) - getBillPostedTimestamp(first.createdAt)
      )
      .map((bill) => this.toBillRecord(bill))
      .filter((bill) => this.statusFilter === 'All' || bill.status === this.statusFilter)
      .filter((bill) => this.categoryFilter === 'All' || bill.category === this.categoryFilter)
      .filter((bill) => !search ||
        bill.name.toLowerCase().includes(search) ||
        bill.room.toLowerCase().includes(search) ||
        bill.category.toLowerCase().includes(search) ||
        bill.description.toLowerCase().includes(search));
  }

  get paymentBillOptions(): BillRecord[] {
    const tenantId = this.paymentTenant?.id;
    if (!tenantId) return [];

    return this.tenantBills
      .filter((bill) => bill.tenantId === tenantId)
      .map((bill) => this.toBillRecord(bill))
      .filter((bill) => bill.balanceDue > 0 && bill.status !== 'Paid')
      .sort((first, second) => first.dueDate.localeCompare(second.dueDate));
  }
  get selectedPaymentBills(): BillRecord[] {
    return this.paymentBillOptions.filter((bill) =>
      this.selectedPaymentBillIds.includes(bill.id)
    );
  }

  get selectedPaymentBillsBalance(): number {
    return this.selectedPaymentBills.reduce((total, bill) => total + bill.balanceDue, 0);
  }

  onPaymentTenantChange(): void {
    this.selectedPaymentBillIds = [];
    this.paymentBillsOpen = false;
    this.paymentAmount = null;
  }

  clearPaymentBillSelection(): void {
    this.selectedPaymentBillIds = [];
    this.paymentAmount = null;
  }

  trackPaymentBill(_index: number, bill: BillRecord): string {
    return bill.id;
  }

  setPaymentBillSelected(billId: string, event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const isSelected = this.selectedPaymentBillIds.includes(billId);
    if (target.checked && !isSelected) {
      this.selectedPaymentBillIds = [...this.selectedPaymentBillIds, billId];
    } else if (!target.checked && isSelected) {
      this.selectedPaymentBillIds = this.selectedPaymentBillIds.filter((id) => id !== billId);
    } else {
      return;
    }
    this.paymentAmount = this.selectedPaymentBillIds.length > 0
      ? Math.round(this.selectedPaymentBillsBalance * 100) / 100
      : null;
  }

  private toBillRecord(bill: TenantBillRecord): BillRecord {
    const amountPaid = Math.max(0, bill.amountPaid ?? 0);
    const category = getBillCategory(bill.category, bill.description);
    const baseAmount = Math.max(0, Number(bill.amount ?? 0));
    const surcharge = normalizeOverdueSurchargeAmount(bill.overdueSurcharge);
    const balanceDue = effectiveBillBalanceDue({
      ...bill,
      category,
      amount: baseAmount,
      amountPaid,
      overdueSurcharge: surcharge
    });
    const tenant = this.tenants.find((item) => item.id === bill.tenantId);
    const surchargeApplied = bill.overdueSurchargeApplied === true || shouldApplyOverdueSurcharge({
      ...bill,
      category,
      amount: baseAmount,
      amountPaid,
      overdueSurcharge: surcharge
    });
    return {
      id: bill.id,
      tenantId: bill.tenantId,
      name: bill.tenantName ?? tenant?.name ?? bill.tenantId,
      room: bill.roomNumber ?? tenant?.roomNumber ?? '-',
      category,
      description: bill.description ?? '',
      amount: baseAmount,
      amountPaid,
      balanceDue,
      dueDate: bill.dueDate ?? '',
      status: this.getBillStatus({ ...bill, category, overdueSurcharge: surcharge, overdueSurchargeApplied: surchargeApplied }, baseAmount, amountPaid, balanceDue),
      lastPaymentDate: bill.lastPaymentDate,
      createdAt: bill.createdAt,
      utilityDetails: bill.utilityDetails,
      overdueSurcharge: surcharge,
      overdueSurchargeApplied: surchargeApplied
    };
  }

  private getBillStatus(
    bill: TenantBillRecord,
    amount: number,
    amountPaid: number,
    balanceDue: number
  ): BillStatus {
    const category = getBillCategory(bill.category, bill.description);
    const surcharge = normalizeOverdueSurchargeAmount(bill.overdueSurcharge);
    const effectiveTotal = effectiveBillTotalDue({
      ...bill,
      category,
      amount,
      amountPaid,
      overdueSurcharge: surcharge
    });
    if (effectiveTotal <= 0 || balanceDue <= 0) {
      return 'Paid';
    }
    if (isDateAfterDueDate(bill.dueDate ?? '') && balanceDue > 0) {
      return 'Overdue';
    }
    if (amountPaid > 0 && balanceDue > 0) {
      return 'Partially Paid';
    }
    return 'Unpaid';
  }

  getPaymentTenantName(payment: PaymentRecord): string {
    return this.tenants.find((tenant) => tenant.id === payment.tenantId)?.name
      ?? payment.tenantEmail
      ?? 'Tenant';
  }

  descriptionPopupForBill(bill: BillRecord) {
    if (bill.category !== 'Penalties' && bill.category !== 'Additional Charges') {
      return null;
    }

    return getBillDescriptionPopup(bill.category, bill.description) ?? {
      category: bill.category,
      description: 'No description was provided for this bill.'
    };
  }

  openBillDescription(bill: BillRecord): void {
    const base = this.descriptionPopupForBill(bill) ?? {
      category: bill.category,
      description: bill.description?.trim() || 'No additional description was provided for this bill.'
    };
    this.activeBillDescription.set({
      ...base,
      originalAmount: this.billOriginalAmount(bill),
      overdueSurcharge: this.displayedBillOverdueSurcharge(bill),
      surchargeApplicable: this.isBillOverdueSurchargeApplicable(bill),
      totalAmountDue: this.billTotalDue(bill),
      balanceDue: bill.balanceDue,
      status: bill.status,
      dueDate: bill.dueDate
    });
    this.adminBillDescriptionDialog.nativeElement.showModal();
  }

  billOriginalAmount(bill: BillRecord): number {
    return Math.max(0, Number(bill.amount ?? 0));
  }

  closeBillDescription(): void {
    if (this.adminBillDescriptionDialog.nativeElement.open) {
      this.adminBillDescriptionDialog.nativeElement.close();
    }
    this.activeBillDescription.set(null);
  }

  closeBillDescriptionOnBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeBillDescription();
    }
  }

  onUtilityTypeChange(type: UtilityBillType): void {
    this.utilityType = type;
    this.utilityValidationError = '';
    if (type === 'electricity') {
      this.prefillPreviousElectricityReading();
    } else {
      this.electricityPreviousReadingAutoFilled = false;
      this.electricityPreviousReadingSourceRoom = '';
      this.electricityCyclePreserved = false;
    }
    this.calculateBill();
  }

  onGenerateTenantChange(): void {
    this.prefillPreviousElectricityReading();
  }

  onGenerateRoomChange(): void {
    this.prefillPreviousElectricityReading();
  }

  onElectricityPreviousReadingInput(): void {
    this.electricityPreviousReadingAutoFilled = false;
    this.calculateBill();
  }

  onElectricitySharedRoomCountChange(): void {
    this.electricitySharedRoomCountTouched = true;
    this.calculateBill();
  }

  private prefillPreviousElectricityReading(): void {
    if (!this.isUtilityBill || this.utilityType !== 'electricity') {
      this.electricityPreviousReadingAutoFilled = false;
      this.electricityPreviousReadingSourceRoom = '';
      return;
    }
    const roomNumber = this.billTarget === 'room'
      ? this.selectedRoomNumber
      : this.selectedTenant?.roomNumber ?? null;
    if (!roomNumber) {
      this.electricityPreviousReadingAutoFilled = false;
      this.electricityPreviousReadingSourceRoom = '';
      return;
    }

    const latestElectricityBill = [...this.tenantBills]
      .filter((bill) => {
        const billRoom = bill.roomNumber ?? this.tenants.find((item) => item.id === bill.tenantId)?.roomNumber;
        if (billRoom !== roomNumber) return false;
        const details = bill.utilityDetails;
        if (!details || details.utilityType === 'water') return false;
        return Number.isFinite(details.electricityCurrentReading) && details.electricityCurrentReading > 0;
      })
      .sort((first, second) => {
        const periodCompare = (second.utilityDetails?.readingPeriodEnd ?? '').localeCompare(
          first.utilityDetails?.readingPeriodEnd ?? ''
        );
        if (periodCompare !== 0) return periodCompare;
        return getBillPostedTimestamp(second.createdAt) - getBillPostedTimestamp(first.createdAt);
      })[0];

    if (latestElectricityBill?.utilityDetails) {
      const lastReading = latestElectricityBill.utilityDetails.electricityCurrentReading;
      this.electricityPreviousReading = lastReading;
      if (this.parseOptionalNumber(this.electricityCurrentReading) < lastReading) {
        this.electricityCurrentReading = lastReading;
      }
      this.electricityPreviousReadingAutoFilled = true;
      this.electricityPreviousReadingSourceRoom = roomNumber;
      this.calculateBill();
      return;
    }

    this.electricityPreviousReadingAutoFilled = false;
    this.electricityPreviousReadingSourceRoom = '';
  }

  get defaultSharedElectricityRoomCount(): number {
    const occupiedRooms = new Set(
      this.tenants
        .filter((tenant) => tenant.status === 'active' && Boolean(tenant.roomNumber))
        .map((tenant) => tenant.roomNumber)
    );
    return occupiedRooms.size > 0 ? occupiedRooms.size : 4;
  }

  readonly compareTenants = (first: Tenant | null, second: Tenant | null): boolean =>
    first?.id === second?.id;

  private parseOptionalNumber(value: number | string | null | undefined): number {
    if (value === null || value === undefined || value === '') {
      return 0;
    }
    return Number(value);
  }

  private resolveSharedRoomCount(): number {
    if (this.electricitySharedRoomCount === null || this.electricitySharedRoomCount === undefined) {
      return this.electricitySharedTotal > 0 ? 0 : 1;
    }
    return Number(this.electricitySharedRoomCount);
  }

  calculateBill(): void {
    const lateSurcharge = this.parseOptionalNumber(this.lateSurchargeAmount);
    if (!Number.isFinite(lateSurcharge) || lateSurcharge < 0) {
      this.utilityValidationError = 'Surcharge after due date must be zero or greater.';
      this.amount = 0;
      return;
    }

    if (this.utilityType === 'water') {
      if (this.waterTotalAmount === null || this.waterTotalAmount === undefined) {
        this.utilityValidationError = '';
        this.amount = 0;
        return;
      }
      const waterAmount = Number(this.waterTotalAmount);
      if (!Number.isFinite(waterAmount) || waterAmount < 0) {
        this.utilityValidationError = 'Total amount due must be greater than zero.';
        this.amount = 0;
        return;
      }
      this.utilityValidationError = '';
      this.amount = Math.round(waterAmount * 100) / 100;
      return;
    }

    const previousReading = this.parseOptionalNumber(this.electricityPreviousReading);
    const currentReading = this.parseOptionalNumber(this.electricityCurrentReading);
    const rate = this.parseOptionalNumber(this.electricityRate);
    const vatc = this.parseOptionalNumber(this.electricityVatcAmount);
    const fc = this.parseOptionalNumber(this.electricityFcAmount);
    const roomCount = this.resolveSharedRoomCount();
    const values = [previousReading, currentReading, rate, vatc, fc];
    if (values.some((value) => !Number.isFinite(value) || value < 0)) {
      this.utilityValidationError = 'Electricity readings, E.R, VATC, and FC must be zero or greater.';
      this.amount = 0;
      return;
    }
    if (this.electricitySharedTotal > 0 && (!Number.isInteger(roomCount) || roomCount < 1)) {
      this.utilityValidationError = 'Divided by rooms must be a whole number of at least 1.';
      this.amount = 0;
      return;
    }
    if (currentReading < previousReading) {
      this.utilityValidationError = 'The current electricity reading cannot be less than the previous reading.';
      this.amount = 0;
      return;
    }
    this.utilityValidationError = '';
    this.amount = Math.round((
      this.electricityEnergyCharge +
      this.electricitySharedChargePerRoom
    ) * 100) / 100;
  }

  get electricityUnits(): number {
    const previous = this.parseOptionalNumber(this.electricityPreviousReading);
    const current = this.parseOptionalNumber(this.electricityCurrentReading);
    if (!Number.isFinite(previous) || !Number.isFinite(current)) {
      return 0;
    }
    return Math.max(0, current - previous);
  }

  get electricityEnergyCharge(): number {
    const rate = this.parseOptionalNumber(this.electricityRate);
    if (!Number.isFinite(rate) || rate < 0) {
      return 0;
    }
    return Math.round(this.electricityUnits * rate * 100) / 100;
  }

  get electricitySharedTotal(): number {
    const vatc = this.parseOptionalNumber(this.electricityVatcAmount);
    const fc = this.parseOptionalNumber(this.electricityFcAmount);
    const safeVatc = Number.isFinite(vatc) && vatc > 0 ? vatc : 0;
    const safeFc = Number.isFinite(fc) && fc > 0 ? fc : 0;
    return Math.round((safeVatc + safeFc) * 100) / 100;
  }

  get electricitySharedChargePerRoom(): number {
    if (this.electricitySharedTotal <= 0) {
      return 0;
    }
    const roomCount = this.resolveSharedRoomCount();
    if (!Number.isInteger(roomCount) || roomCount < 1) {
      return 0;
    }
    return Math.round((this.electricitySharedTotal / roomCount) * 100) / 100;
  }

  private get utilityDetails(): UtilityBillDetails {
    const surcharge = normalizeOverdueSurchargeAmount(this.parseOptionalNumber(this.lateSurchargeAmount));
    if (this.utilityType === 'water') {
      return {
        utilityType: 'water',
        readingPeriodStart: this.utilityPeriodStart,
        readingPeriodEnd: this.utilityPeriodEnd,
        waterAmount: this.amount,
        waterUnits: 0,
        waterRate: 0,
        electricityPreviousReading: 0,
        electricityCurrentReading: 0,
        electricityRate: 0,
        additionalCharges: 0,
        additionalChargeDescription: '',
        lateSurchargeAmount: surcharge,
        roomTotalAmount: this.amount
      };
    }

    const vatcAmount = Math.round(Math.max(0, this.parseOptionalNumber(this.electricityVatcAmount)) * 100) / 100;
    const fcAmount = Math.round(Math.max(0, this.parseOptionalNumber(this.electricityFcAmount)) * 100) / 100;
    const resolvedRoomCount = this.resolveSharedRoomCount();
    const sharedRoomCount = Number.isInteger(resolvedRoomCount) && resolvedRoomCount >= 1 ? resolvedRoomCount : 1;
    const sharedChargePerRoom = this.electricitySharedChargePerRoom;
    const sharedChargeDescription = this.electricitySharedTotal > 0
      ? `Shared charges (VATC + FC ÷ ${sharedRoomCount} room${sharedRoomCount === 1 ? '' : 's'})`
      : '';

    return {
      utilityType: 'electricity',
      readingPeriodStart: this.utilityPeriodStart,
      readingPeriodEnd: this.utilityPeriodEnd,
      waterAmount: 0,
      waterUnits: 0,
      waterRate: 0,
      electricityPreviousReading: this.parseOptionalNumber(this.electricityPreviousReading),
      electricityCurrentReading: this.parseOptionalNumber(this.electricityCurrentReading),
      electricityRate: this.parseOptionalNumber(this.electricityRate),
      vatcAmount,
      fcAmount,
      sharedRoomCount,
      sharedChargePerRoom,
      additionalCharges: sharedChargePerRoom,
      additionalChargeDescription: sharedChargeDescription,
      lateSurchargeAmount: surcharge,
      roomTotalAmount: this.amount
    };
  }

  get utilityDescription(): string {
    const label = this.utilityType === 'water' ? 'Water bill' : 'Electricity bill';
    return `${label} · ${this.utilityPeriodStart} to ${this.utilityPeriodEnd}`;
  }

  get isUtilityBill(): boolean {
    return this.billCategory === 'Utilities';
  }

  get sharedRoomBillOptions(): SharedRoomBillOption[] {
    const tenantsByRoom = new Map<string, Tenant[]>();
    this.tenants
      .filter((tenant) => tenant.status === 'active')
      .forEach((tenant) => {
        const tenants = tenantsByRoom.get(tenant.roomNumber) ?? [];
        tenants.push(tenant);
        tenantsByRoom.set(tenant.roomNumber, tenants);
      });

    return [...tenantsByRoom.entries()]
      .flatMap(([roomNumber, tenants]) => {
        const room = this.rooms.find((item) => item.number === Number(roomNumber));
        const roomType = room?.roomType ??
          tenants[0]?.roomType ??
          (Number(roomNumber) >= 201 ? 'Shared' : 'Single');
        const totalOccupants = tenants.reduce(
          (total, tenant) => total + (tenant.numberOfOccupants ?? 1),
          0
        );
        if (roomType !== 'Shared' || room?.status === 'maintenance' || totalOccupants < 1) {
          return [];
        }
        return [{ roomNumber, tenants, totalOccupants }];
      })
      .sort((first, second) => Number(first.roomNumber) - Number(second.roomNumber));
  }

  get selectedRoomBillOption(): SharedRoomBillOption | undefined {
    return this.sharedRoomBillOptions.find(
      (room) => room.roomNumber === this.selectedRoomNumber
    );
  }

  get isSharedRoomMeteredSplit(): boolean {
    return this.isUtilityBill && this.utilityType === 'electricity';
  }

  get roomBillSplitPreview(): RoomBillSplitPreview[] {
    const room = this.selectedRoomBillOption;
    const totalAmount = this.isUtilityBill ? this.amount : this.chargeAmount ?? 0;
    if (!room || !Number.isFinite(totalAmount) || totalAmount <= 0) return [];

    const tenants = [...room.tenants].sort((first, second) => first.id.localeCompare(second.id));
    if (!this.isSharedRoomMeteredSplit) {
      return tenants.map((tenant) => {
        const count = Math.max(tenant.numberOfOccupants ?? 1, 1);
        return {
          tenant,
          amount: Math.round((totalAmount * count) * 100) / 100
        };
      });
    }

    let remainingAmount = Math.round(totalAmount * 100) / 100;
    return tenants.map((tenant, index) => {
      const count = tenant.numberOfOccupants ?? 1;
      const share = index === tenants.length - 1
        ? remainingAmount
        : Math.round((totalAmount * count / room.totalOccupants) * 100) / 100;
      remainingAmount = Math.round((remainingAmount - share) * 100) / 100;
      return { tenant, amount: share };
    });
  }

  get canConfigureOverdueSurcharge(): boolean {
    return !this.isUtilityBill && isOverdueSurchargeEligibleCategory(this.billCategory);
  }

  onBillCategoryChange(): void {
    if (!this.canConfigureOverdueSurcharge) {
      this.overdueSurcharge = 0;
    }
    if (this.isUtilityBill && this.utilityType === 'electricity') {
      this.prefillPreviousElectricityReading();
      this.calculateBill();
    } else {
      this.electricityCyclePreserved = false;
    }
  }

  get generateBillStatusHint(): string {
    if (this.billTarget === 'tenant' && !this.selectedTenant) {
      return 'Select a tenant above to enable bill generation.';
    }
    if (this.billTarget === 'room' && !this.selectedRoomBillOption) {
      return 'Select a shared room above to enable bill generation.';
    }
    if (this.isUtilityBill) {
      if (this.utilityValidationError) {
        return this.utilityValidationError;
      }
      if (!this.utilityPeriodStart || !this.utilityPeriodEnd || !this.utilityDueDate) {
        return 'Select the reading period start, reading period end, and due date.';
      }
      if (this.utilityPeriodEnd < this.utilityPeriodStart) {
        return 'Reading period end date cannot be earlier than the start date.';
      }
      if (this.amount <= 0) {
        return this.utilityType === 'water'
          ? 'Enter a water total amount due greater than ₱0.'
          : 'Enter electric readings (current higher than previous) or shared charges so the total is greater than ₱0.';
      }
      return 'Ready to generate this utility bill. Surcharge after due date is optional.';
    }
    if (!this.chargeAmount || this.chargeAmount <= 0 || !this.chargeDueDate) {
      return 'Enter a positive amount and due date to enable generation.';
    }
    return 'Ready to generate this bill.';
  }

  get canGenerateBill(): boolean {
    const hasTarget = this.billTarget === 'tenant'
      ? Boolean(this.selectedTenant)
      : Boolean(this.selectedRoomBillOption);
    if (!hasTarget) return false;
    const parsedOverdueSurcharge = this.parseOptionalNumber(this.overdueSurcharge);
    const validOverdueSurcharge = !this.canConfigureOverdueSurcharge ||
      (Number.isFinite(parsedOverdueSurcharge) && parsedOverdueSurcharge >= 0);
    return this.isUtilityBill
      ? this.amount > 0 &&
        Boolean(this.utilityPeriodStart && this.utilityPeriodEnd && this.utilityDueDate) &&
        this.utilityPeriodEnd >= this.utilityPeriodStart &&
        !this.utilityValidationError
      : Boolean(this.chargeAmount && this.chargeAmount > 0 && this.chargeDueDate) &&
        validOverdueSurcharge;
  }

  hasPendingPaymentSubmissionForBill(billId: string): boolean {
    return this.pendingPaymentSubmissions.some((submission) =>
      Array.isArray(submission.billIds) && submission.billIds.includes(billId)
    );
  }

  canEditBill(bill: BillRecord): boolean {
    return bill.amountPaid <= 0 &&
      bill.status !== 'Paid' &&
      bill.balanceDue > 0 &&
      !this.hasPendingPaymentSubmissionForBill(bill.id);
  }

  canEditBillOverdueSurcharge(bill: BillRecord | null): boolean {
    return Boolean(bill && isOverdueSurchargeEligibleCategory(bill.category));
  }

  isSharedSplitUtilityBill(bill: BillRecord | null): boolean {
    return Boolean(
      bill?.utilityDetails &&
      Number(bill.utilityDetails.roomTotalAmount ?? 0) > bill.amount + 0.01
    );
  }

  openEditBillModal(bill: BillRecord): void {
    if (!this.canEditBill(bill) || this.savingBillEdit) {
      return;
    }
    this.editingBill = bill;
    this.editBillAmount = bill.amount;
    this.editBillDueDate = bill.dueDate;
    this.editBillDescription = bill.description || bill.category;
    this.editBillOverdueSurcharge = this.configuredOverdueSurcharge(bill);
    this.editBillReason = '';
    this.editBillError = '';
  }

  closeEditBillModal(): void {
    if (this.savingBillEdit) {
      return;
    }
    this.editingBill = null;
    this.editBillAmount = null;
    this.editBillDueDate = '';
    this.editBillDescription = '';
    this.editBillOverdueSurcharge = 0;
    this.editBillReason = '';
    this.editBillError = '';
  }

  get canSaveBillEdit(): boolean {
    if (!this.editingBill || this.savingBillEdit) {
      return false;
    }
    const amount = Number(this.editBillAmount);
    const surcharge = this.parseOptionalNumber(this.editBillOverdueSurcharge);
    const validSurcharge = !this.canEditBillOverdueSurcharge(this.editingBill) ||
      (Number.isFinite(surcharge) && surcharge >= 0);
    return Number.isFinite(amount) &&
      amount > 0 &&
      Boolean(this.editBillDueDate) &&
      validSurcharge;
  }

  async saveBillEdit(): Promise<void> {
    const bill = this.editingBill;
    if (!bill || this.savingBillEdit) {
      return;
    }
    const amount = Math.round(Number(this.editBillAmount) * 100) / 100;
    const surcharge = this.canEditBillOverdueSurcharge(bill)
      ? normalizeOverdueSurchargeAmount(this.parseOptionalNumber(this.editBillOverdueSurcharge))
      : 0;
    if (!Number.isFinite(amount) || amount <= 0 || !this.editBillDueDate) {
      this.editBillError = 'Enter a positive amount and a valid due date.';
      return;
    }

    this.editBillError = '';
    this.savingBillEdit = true;
    try {
      const result = await this.authService.updateTenantBill({
        billId: bill.id,
        amount,
        dueDate: this.editBillDueDate,
        description: this.editBillDescription.trim() || bill.category,
        overdueSurcharge: surcharge,
        ...(this.editBillReason.trim() ? { editReason: this.editBillReason.trim() } : {})
      });
      this.tenantService.applyServerTenantUpdate(result.tenantId, { balance: result.balance });
      this.triggerToast(`Updated ${bill.category} bill for ${bill.name} to ₱${result.amount.toLocaleString()}.`);
      this.savingBillEdit = false;
      this.closeEditBillModal();
    } catch (error) {
      console.error('Bill could not be updated:', error);
      this.editBillError = (error as { message?: string }).message ?? 'The bill could not be updated.';
    } finally {
      this.savingBillEdit = false;
    }
  }

  openPaymentProof(url: string | undefined, title: string, subtitle?: string): void {
    const trimmedUrl = url?.trim();
    if (!trimmedUrl) {
      return;
    }
    this.activePaymentProof.set({ url: trimmedUrl, title, subtitle });
  }

  closePaymentProof(): void {
    this.activePaymentProof.set(null);
  }

  openUtilityStatement(bill: BillRecord): void {
    if (bill.category !== 'Utilities') return;
    this.activeUtilityBill.set({
      id: bill.id,
      tenantName: bill.name,
      roomNumber: bill.room,
      amount: bill.amount,
      amountPaid: bill.amountPaid,
      balanceDue: bill.balanceDue,
      dueDate: bill.dueDate,
      status: bill.status,
      description: bill.description,
      lastPaymentDate: bill.lastPaymentDate,
      createdAt: bill.createdAt,
      overdueSurcharge: bill.overdueSurcharge,
      overdueSurchargeApplied: bill.overdueSurchargeApplied,
      utilityDetails: bill.utilityDetails
    });
  }

  onBillTargetChange(target: 'tenant' | 'room'): void {
    this.billTarget = target;
    this.selectedTenant = null;
    this.selectedRoomNumber = null;
    this.electricityPreviousReadingAutoFilled = false;
    this.electricityPreviousReadingSourceRoom = '';
  }

  get selectedRoomOccupants(): number {
    return this.selectedTenant
      ? this.tenantService.getRoomCapacitySummary(
        Number.parseInt(this.selectedTenant.roomNumber, 10)
      ).currentOccupants
      : 0;
  }

  get selectedRoomType(): string | undefined {
    const tenant = this.selectedTenant;
    if (!tenant) {
      return undefined;
    }
    const roomType = this.tenantService.getRoomsSnapshot().find(
      (room) => room.number === Number.parseInt(tenant.roomNumber, 10)
    )?.roomType ?? tenant.roomType;
    return roomType ?? (Number.parseInt(tenant.roomNumber, 10) >= 201 ? 'Shared' : 'Single');
  }

  get selectedTenantUtilityShare(): number {
    if (!this.selectedTenant) {
      return 0;
    }
    if (this.selectedRoomType !== 'Shared' || !this.isSharedRoomMeteredSplit) {
      return this.amount;
    }
    if (this.selectedRoomOccupants < 1) {
      return 0;
    }
    const tenantOccupants = this.selectedTenant.numberOfOccupants ?? 1;
    return Math.round(
      this.amount * tenantOccupants / this.selectedRoomOccupants * 100
    ) / 100;
  }

  get utilityDistributionDescription(): string {
    if (this.selectedRoomType === 'Shared' && this.isSharedRoomMeteredSplit) {
      return `Metered electricity split across ${this.selectedRoomOccupants} current occupant(s).`;
    }
    if (this.selectedRoomType === 'Shared' && this.utilityType === 'water') {
      return 'Billed directly as a fixed water amount to the selected tenant account.';
    }
    return 'Billed as one room-level utility amount to the selected tenant account.';
  }

  async generateBill(): Promise<void> {
    try {
      if (this.billTarget === 'room') {
        const room = this.selectedRoomBillOption;
        if (!room || !this.canGenerateBill) {
          this.triggerToast('Select an active shared room and enter valid bill details.', true);
          return;
        }
        const totalAmount = this.isUtilityBill ? this.amount : (this.chargeAmount ?? 0);
        const overdueSurcharge = this.isUtilityBill
          ? normalizeOverdueSurchargeAmount(this.lateSurchargeAmount)
          : this.canConfigureOverdueSurcharge
            ? normalizeOverdueSurchargeAmount(this.overdueSurcharge)
            : 0;
        const result = await this.authService.createRoomBill({
          roomNumber: room.roomNumber,
          totalAmount,
          dueDate: this.isUtilityBill ? this.utilityDueDate : this.chargeDueDate,
          category: this.billCategory,
          description: this.isUtilityBill ? this.utilityDescription : this.chargeDescription.trim(),
          ...(this.isUtilityBill ? { utilityDetails: this.utilityDetails } : {}),
          ...(overdueSurcharge > 0 || (!this.isUtilityBill && this.canConfigureOverdueSurcharge)
            ? { overdueSurcharge }
            : {})
        });
        result.tenantBalances.forEach(({ tenantId, balance }) =>
          this.tenantService.applyServerTenantUpdate(tenantId, { balance })
        );
        const toastLabel = this.isUtilityBill
          ? (this.utilityType === 'water' ? 'Water' : 'Electricity')
          : this.billCategory;
        this.triggerToast(
          this.isSharedRoomMeteredSplit
            ? `${toastLabel} bill split across ${result.billCount} tenant(s) in Room ${room.roomNumber}.`
            : `${toastLabel} bill generated (fixed per person) for ${result.billCount} tenant(s) in Room ${room.roomNumber}.`
        );
        if (this.isUtilityBill && this.utilityType === 'electricity') {
          this.resetAfterElectricityBill();
        } else {
          this.resetGenerateForm();
        }
        return;
      }

      const tenant = this.selectedTenant;
      if (!tenant) return;
      if (!this.canGenerateBill) {
        this.triggerToast(this.isUtilityBill
          ? 'Enter a positive utility amount.'
          : 'Enter a positive amount and due date for this bill.', true);
        return;
      }

      if (this.isUtilityBill) {
        const selectedShare = this.selectedTenantUtilityShare;
        const utilityOverdueSurcharge = normalizeOverdueSurchargeAmount(this.lateSurchargeAmount);
        const result = await this.authService.createRoomBill({
          tenantId: tenant.id,
          totalAmount: this.amount,
          dueDate: this.utilityDueDate,
          category: 'Utilities',
          description: this.utilityDescription,
          utilityDetails: this.utilityDetails,
          ...(utilityOverdueSurcharge > 0 ? { overdueSurcharge: utilityOverdueSurcharge } : {})
        });
        result.tenantBalances.forEach(({ tenantId, balance }) =>
          this.tenantService.applyServerTenantUpdate(tenantId, { balance })
        );
        const utilityLabel = this.utilityType === 'water' ? 'water' : 'electricity';
        this.triggerToast(
          `Room ${result.roomNumber} ${utilityLabel} bill created for ${result.billCount} tenant account(s). ` +
          `Your selected tenant's share is ₱${selectedShare.toLocaleString()}.`
        );
        if (this.utilityType === 'electricity') {
          this.resetAfterElectricityBill();
        } else {
          this.resetGenerateForm();
        }
        return;
      }

      const overdueSurcharge = this.canConfigureOverdueSurcharge
        ? normalizeOverdueSurchargeAmount(this.overdueSurcharge)
        : 0;
      const result = await this.authService.createTenantBill({
        tenantId: tenant.id,
        amount: this.chargeAmount ?? 0,
        dueDate: this.chargeDueDate,
        category: this.billCategory,
        description: this.chargeDescription.trim(),
        ...(this.canConfigureOverdueSurcharge ? { overdueSurcharge } : {})
      });
      this.tenantService.applyServerTenantUpdate(tenant.id, { balance: result.balance });
      this.triggerToast(`${this.billCategory} bill created for ${tenant.name}.`);
      this.resetGenerateForm();
    } catch (error) {
      console.error('Tenant bill could not be created:', error);
      this.triggerToast((error as { message?: string }).message ?? 'The bill could not be created.', true);
    }
  }

  async recordPayment(): Promise<void> {
    if (!this.paymentTenant || !this.paymentAmount || !this.paymentDate) return;
    const tenant = this.paymentTenant;
    try {
      const balance = await this.authService.recordTenantPayment({
        tenantId: tenant.id,
        amount: this.paymentAmount,
        method: this.paymentMethod,
        paymentDate: this.paymentDate,
        target: this.selectedPaymentBillIds.length > 0 ? 'bills' : 'credit',
        billIds: [...this.selectedPaymentBillIds]
      });
      this.tenantService.applyServerTenantUpdate(tenant.id, { balance });
      this.triggerToast(this.selectedPaymentBillIds.length > 0
        ? `Payment of ₱${this.paymentAmount.toLocaleString()} recorded for selected bills. Any remainder was added to ${tenant.name}'s credit.`
        : `Payment of ₱${this.paymentAmount.toLocaleString()} added to ${tenant.name}'s credit.`);
      this.resetPaymentForm();
    } catch (error) {
      console.error('Tenant payment could not be recorded:', error);
      this.triggerToast((error as { message?: string }).message ?? 'The payment could not be recorded.', true);
    }
  }

  async reviewPaymentSubmission(
    submission: PaymentSubmission,
    decision: 'approve' | 'reject'
  ): Promise<void> {
    if (this.paymentReviewingId) return;
    const rejectionReason = this.paymentRejectionReasons[submission.id]?.trim() ?? '';
    if (decision === 'reject' && !rejectionReason) {
      this.triggerToast('Enter a reason before rejecting this payment.', true);
      return;
    }
    this.paymentReviewingId = submission.id;
    try {
      const result = await this.authService.verifyTenantPaymentSubmission({
        submissionId: submission.id,
        decision,
        ...(decision === 'reject' ? { rejectionReason } : {})
      });
      if (decision === 'approve' && result.balance !== undefined) {
        this.tenantService.applyServerTenantUpdate(submission.tenantId, {
          balance: result.balance
        });
      }
      delete this.paymentRejectionReasons[submission.id];
      this.triggerToast(decision === 'approve'
        ? 'Payment verified and applied to the tenant account.'
        : 'Payment submission rejected; the tenant has been notified.');
    } catch (error) {
      console.error(`Payment submission could not be ${decision === 'approve' ? 'approved' : 'rejected'}:`, error);
      this.triggerToast((error as { message?: string }).message
        ?? 'The payment submission could not be reviewed.', true);
    } finally {
      this.paymentReviewingId = null;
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

  triggerToast(message: string, isError = false): void {
    this.toastMessage = message;
    this.toastIsError = isError;
    this.showToast = true;
    if (this.toastTimerId) {
      clearTimeout(this.toastTimerId);
    }
    this.toastTimerId = setTimeout(() => {
      this.showToast = false;
      this.toastTimerId = null;
    }, 4000);
  }

  resetAfterElectricityBill(): void {
    this.selectedTenant = null;
    this.selectedRoomNumber = null;
    this.electricityPreviousReading = 0;
    this.electricityCurrentReading = 0;
    this.electricityPreviousReadingAutoFilled = false;
    this.electricityPreviousReadingSourceRoom = '';
    this.utilityValidationError = '';
    this.electricityCyclePreserved = true;
    this.calculateBill();
  }

  resetElectricityCycle(): void {
    this.utilityPeriodStart = this.getDefaultUtilityPeriodStart();
    this.utilityPeriodEnd = this.getTodayDate();
    this.utilityDueDate = this.getDefaultDueDate();
    this.electricityPreviousReading = 0;
    this.electricityCurrentReading = 0;
    this.electricityRate = 11;
    this.electricityVatcAmount = 0;
    this.electricityFcAmount = 0;
    this.electricitySharedRoomCountTouched = false;
    this.electricitySharedRoomCount = this.defaultSharedElectricityRoomCount;
    this.electricityPreviousReadingAutoFilled = false;
    this.electricityPreviousReadingSourceRoom = '';
    this.electricityCyclePreserved = false;
    this.lateSurchargeAmount = 0;
    this.utilityValidationError = '';
    this.calculateBill();
  }

  resetGenerateForm(): void {
    this.billTarget = 'tenant';
    this.selectedTenant = null;
    this.selectedRoomNumber = null;
    this.billCategory = 'Utilities';
    this.chargeDescription = '';
    this.chargeAmount = null;
    this.chargeDueDate = this.getDefaultDueDate();
    this.overdueSurcharge = 0;
    this.utilityType = 'water';
    this.utilityPeriodStart = this.getDefaultUtilityPeriodStart();
    this.utilityPeriodEnd = this.getTodayDate();
    this.utilityDueDate = this.getDefaultDueDate();
    this.waterTotalAmount = null;
    this.electricityPreviousReading = 0;
    this.electricityCurrentReading = 0;
    this.electricityRate = 11;
    this.electricityVatcAmount = 0;
    this.electricityFcAmount = 0;
    this.electricitySharedRoomCountTouched = false;
    this.electricitySharedRoomCount = this.defaultSharedElectricityRoomCount;
    this.electricityPreviousReadingAutoFilled = false;
    this.electricityPreviousReadingSourceRoom = '';
    this.electricityCyclePreserved = false;
    this.lateSurchargeAmount = 0;
    this.utilityValidationError = '';
    this.amount = 0;
  }

  billTotalDue(bill: BillRecord): number {
    return effectiveBillTotalDue(bill);
  }

  configuredOverdueSurcharge(bill: BillRecord): number {
    return normalizeOverdueSurchargeAmount(bill.overdueSurcharge);
  }

  displayedBillOverdueSurcharge(bill: BillRecord): number {
    return displayedOverdueSurcharge(bill);
  }

  isBillOverdueSurchargeApplicable(bill: BillRecord): boolean {
    return this.displayedBillOverdueSurcharge(bill) > 0;
  }

  resetPaymentForm(): void {
    this.paymentTenant = null;
    this.paymentAmount = null;
    this.paymentMethod = 'Cash';
    this.paymentDate = new Date().toISOString().split('T')[0];
    this.selectedPaymentBillIds = [];
    this.paymentBillsOpen = false;
  }

  private getDefaultDueDate(): string {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 15);
    return dueDate.toISOString().slice(0, 10);
  }

  private getTodayDate(): string {
    const today = new Date();
    return new Date(today.getTime() - today.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 10);
  }

  private getDefaultUtilityPeriodStart(): string {
    const start = new Date();
    start.setDate(1);
    return new Date(start.getTime() - start.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 10);
  }

}
