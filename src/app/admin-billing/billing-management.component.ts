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
import { UtilityBillDetails, UtilityBillStatementData } from '../utility-bill.model';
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
  overdueSurcharge = 0;
  utilityPeriodStart = this.getDefaultUtilityPeriodStart();
  utilityPeriodEnd = this.getTodayDate();
  utilityDueDate = this.getDefaultDueDate();
  waterUnits = 0;
  waterRate = 10;
  electricityPreviousReading = 0;
  electricityCurrentReading = 0;
  electricityRate = 8;
  additionalUtilityCharges = 0;
  additionalUtilityChargeDescription = '';
  lateSurchargeAmount = 0;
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

  // Toast
  showToast: boolean = false;
  toastMessage: string = '';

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
      .subscribe(tenants => this.tenants = tenants);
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

  calculateBill(): void {
    const values = [
      this.waterUnits,
      this.waterRate,
      this.electricityPreviousReading,
      this.electricityCurrentReading,
      this.electricityRate,
      this.additionalUtilityCharges,
      this.lateSurchargeAmount
    ];
    if (values.some((value) => !Number.isFinite(value) || value < 0)) {
      this.utilityValidationError = 'Utility readings, rates, and charges must be zero or greater.';
      this.amount = 0;
      return;
    }
    if (this.electricityCurrentReading < this.electricityPreviousReading) {
      this.utilityValidationError = 'The current electricity reading cannot be less than the previous reading.';
      this.amount = 0;
      return;
    }
    this.utilityValidationError = '';
    this.amount = Math.round((
      this.waterUnits * this.waterRate +
      this.electricityUnits * this.electricityRate +
      this.additionalUtilityCharges
    ) * 100) / 100;
  }

  get electricityUnits(): number {
    return Math.max(0, this.electricityCurrentReading - this.electricityPreviousReading);
  }

  private get utilityDetails(): UtilityBillDetails {
    return {
      readingPeriodStart: this.utilityPeriodStart,
      readingPeriodEnd: this.utilityPeriodEnd,
      waterUnits: this.waterUnits,
      waterRate: this.waterRate,
      electricityPreviousReading: this.electricityPreviousReading,
      electricityCurrentReading: this.electricityCurrentReading,
      electricityRate: this.electricityRate,
      additionalCharges: this.additionalUtilityCharges,
      additionalChargeDescription: this.additionalUtilityChargeDescription.trim(),
      lateSurchargeAmount: this.lateSurchargeAmount,
      roomTotalAmount: this.amount
    };
  }

  get utilityDescription(): string {
    return `Utility charges · ${this.utilityPeriodStart} to ${this.utilityPeriodEnd}`;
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

  get roomBillSplitPreview(): RoomBillSplitPreview[] {
    const room = this.selectedRoomBillOption;
    const totalAmount = this.isUtilityBill ? this.amount : this.chargeAmount ?? 0;
    if (!room || !Number.isFinite(totalAmount) || totalAmount <= 0) return [];

    const tenants = [...room.tenants].sort((first, second) => first.id.localeCompare(second.id));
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
  }

  get canGenerateBill(): boolean {
    const hasTarget = this.billTarget === 'tenant'
      ? Boolean(this.selectedTenant)
      : Boolean(this.selectedRoomBillOption);
    if (!hasTarget) return false;
    const validOverdueSurcharge = !this.canConfigureOverdueSurcharge ||
      (Number.isFinite(this.overdueSurcharge) && this.overdueSurcharge >= 0);
    return this.isUtilityBill
      ? this.amount > 0 &&
        Boolean(this.utilityPeriodStart && this.utilityPeriodEnd && this.utilityDueDate) &&
        this.utilityPeriodEnd >= this.utilityPeriodStart &&
        !this.utilityValidationError
      : Boolean(this.chargeAmount && this.chargeAmount > 0 && this.chargeDueDate) &&
        validOverdueSurcharge;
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
      utilityDetails: bill.utilityDetails
    });
  }

  onBillTargetChange(target: 'tenant' | 'room'): void {
    this.billTarget = target;
    this.selectedTenant = null;
    this.selectedRoomNumber = null;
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
    if (this.selectedRoomType !== 'Shared') {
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
    return this.selectedRoomType === 'Shared'
      ? `Split across ${this.selectedRoomOccupants} current occupant(s).`
      : 'Billed as one room-level utility amount to the selected tenant account.';
  }

  async generateBill(): Promise<void> {
    try {
      if (this.billTarget === 'room') {
        const room = this.selectedRoomBillOption;
        if (!room || !this.canGenerateBill) {
          this.triggerToast('Select an active shared room and enter valid bill details.');
          return;
        }
        const totalAmount = this.isUtilityBill ? this.amount : (this.chargeAmount ?? 0);
        const overdueSurcharge = this.canConfigureOverdueSurcharge
          ? normalizeOverdueSurchargeAmount(this.overdueSurcharge)
          : 0;
        const result = await this.authService.createRoomBill({
          roomNumber: room.roomNumber,
          totalAmount,
          dueDate: this.isUtilityBill ? this.utilityDueDate : this.chargeDueDate,
          category: this.billCategory,
          description: this.isUtilityBill ? this.utilityDescription : this.chargeDescription.trim(),
          ...(this.isUtilityBill ? { utilityDetails: this.utilityDetails } : {}),
          ...(!this.isUtilityBill && this.canConfigureOverdueSurcharge ? { overdueSurcharge } : {})
        });
        result.tenantBalances.forEach(({ tenantId, balance }) =>
          this.tenantService.applyServerTenantUpdate(tenantId, { balance })
        );
        this.triggerToast(
          `${this.billCategory} bill split across ${result.billCount} tenant(s) in Room ${room.roomNumber}.`
        );
        this.resetGenerateForm();
        return;
      }

      const tenant = this.selectedTenant;
      if (!tenant) return;
      if (!this.canGenerateBill) {
        this.triggerToast(this.isUtilityBill
          ? 'Enter a positive utility amount.'
          : 'Enter a positive amount and due date for this bill.');
        return;
      }

      if (this.isUtilityBill) {
        const selectedShare = this.selectedTenantUtilityShare;
        const result = await this.authService.createRoomBill({
          tenantId: tenant.id,
          totalAmount: this.amount,
          dueDate: this.utilityDueDate,
          category: 'Utilities',
          description: this.utilityDescription,
          utilityDetails: this.utilityDetails
        });
        result.tenantBalances.forEach(({ tenantId, balance }) =>
          this.tenantService.applyServerTenantUpdate(tenantId, { balance })
        );
        this.triggerToast(
          `Room ${result.roomNumber} utility bill created for ${result.billCount} tenant account(s). ` +
          `Your selected tenant's share is ₱${selectedShare.toLocaleString()}.`
        );
        this.resetGenerateForm();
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
      this.triggerToast((error as { message?: string }).message ?? 'The bill could not be created.');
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
      this.triggerToast((error as { message?: string }).message ?? 'The payment could not be recorded.');
    }
  }

  async reviewPaymentSubmission(
    submission: PaymentSubmission,
    decision: 'approve' | 'reject'
  ): Promise<void> {
    if (this.paymentReviewingId) return;
    const rejectionReason = this.paymentRejectionReasons[submission.id]?.trim() ?? '';
    if (decision === 'reject' && !rejectionReason) {
      this.triggerToast('Enter a reason before rejecting this payment.');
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
        ?? 'The payment submission could not be reviewed.');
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

  triggerToast(message: string): void {
    this.toastMessage = message;
    this.showToast = true;
    setTimeout(() => this.showToast = false, 3000);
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
    this.utilityPeriodStart = this.getDefaultUtilityPeriodStart();
    this.utilityPeriodEnd = this.getTodayDate();
    this.utilityDueDate = this.getDefaultDueDate();
    this.waterUnits = 0;
    this.waterRate = 10;
    this.electricityPreviousReading = 0;
    this.electricityCurrentReading = 0;
    this.electricityRate = 8;
    this.additionalUtilityCharges = 0;
    this.additionalUtilityChargeDescription = '';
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
