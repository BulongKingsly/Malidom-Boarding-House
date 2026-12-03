import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Firestore,
  collection,
  collectionData,
  query,
  where
} from '@angular/fire/firestore';
import { map, Observable, of } from 'rxjs';
import { AuthService } from '../auth.service';
import { TenantService } from '../tenant-management/tenant.service';
import { BillDescriptionComponent } from '../bill-description.component';
import { UtilityBillStatementComponent } from '../utility-bill-statement.component';
import { UtilityBillDetails, UtilityBillStatementData } from '../utility-bill.model';
import {
  BILL_CATEGORIES,
  BillCategory,
  getBillDescriptionPopup,
  getBillCategory,
  getBillPostedTimestamp,
  normalizeOverdueSurchargeAmount,
  effectiveBillBalanceDue,
  effectiveBillTotalDue,
  displayedOverdueSurcharge,
  shouldApplyOverdueSurcharge,
  isDateAfterDueDate
} from '../billing-category';

interface TenantBill {
  id: string;
  tenantName?: string;
  roomNumber?: string;
  description?: string;
  amount: number;
  amountPaid?: number;
  balanceDue?: number;
  category?: string;
  dueDate: string;
  status: 'Paid' | 'Partially Paid' | 'Unpaid' | 'Overdue';
  createdAt?: unknown;
  lastPaymentDate?: string;
  utilityDetails?: UtilityBillDetails;
  overdueSurcharge?: number;
  overdueSurchargeApplied?: boolean;
}

interface TenantPayment {
  id: string;
  amount: number;
  method: string;
  paymentDate: string;
  proofImageUrl?: string;
  appliedToBillCategory?: string;
  appliedToSecurityDeposit?: number;
}

interface TenantSecurityDeposit {
  id: string;
  amount: number;
  amountPaid: number;
  balanceDue: number;
  months?: number;
  dueDate: string;
  status: 'Paid' | 'Unpaid';
  createdAt?: unknown;
}

@Component({
  selector: 'app-tenant-billing',
  standalone: true,
  imports: [CommonModule, FormsModule, BillDescriptionComponent, UtilityBillStatementComponent],
  templateUrl: './tenant-billing.component.html',
  styleUrls: ['./tenant-billing.component.css']
})
export class TenantBillingComponent implements OnInit {
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly destroyRef = inject(DestroyRef);
  private readonly tenantService = inject(TenantService);
  readonly bills$: Observable<TenantBill[]>;
  readonly securityDeposits$: Observable<TenantSecurityDeposit[]>;
  readonly payments$: Observable<TenantPayment[]>;
  private readonly currentTenantName: string;
  readonly billCategories = BILL_CATEGORIES;
  readonly billStatuses: readonly TenantBill['status'][] = [
    'Paid',
    'Partially Paid',
    'Unpaid',
    'Overdue'
  ];
  categoryFilter: 'All' | BillCategory = 'All';
  statusFilter: 'All' | TenantBill['status'] = 'All';
  bills: TenantBill[] = [];
  readonly activeUtilityBill = signal<UtilityBillStatementData | null>(null);

  get filteredBills(): TenantBill[] {
    return [...this.bills]
      .filter((bill) =>
        this.categoryFilter === 'All' ||
          getBillCategory(bill.category, bill.description) === this.categoryFilter
      )
      .filter((bill) =>
        this.statusFilter === 'All' || this.billStatus(bill) === this.statusFilter
      )
      .sort((first, second) =>
        getBillPostedTimestamp(second.createdAt) - getBillPostedTimestamp(first.createdAt)
      );
  }

  constructor(authService: AuthService) {
    this.currentTenantName = authService.getCurrentUser()?.fullname ?? 'Tenant';
    const tenantId = authService.getCurrentUser()?.id;
    if (!this.firestore || !tenantId) {
      this.bills$ = of([]);
      this.securityDeposits$ = of([]);
      this.payments$ = of([]);
      return;
    }

    this.bills$ = collectionData(
      query(collection(this.firestore, 'bills'), where('tenantId', '==', tenantId)),
      { idField: 'id' }
    ) as Observable<TenantBill[]>;
    this.securityDeposits$ = (collectionData(
      query(collection(this.firestore, 'securityDeposits'), where('tenantId', '==', tenantId)),
      { idField: 'id' }
    ) as Observable<TenantSecurityDeposit[]>).pipe(
      map((deposits) =>
        [...deposits].sort((first, second) =>
          getBillPostedTimestamp(second.createdAt) - getBillPostedTimestamp(first.createdAt)
        )
      )
    );
    this.payments$ = (collectionData(
      query(collection(this.firestore, 'payments'), where('tenantId', '==', tenantId)),
      { idField: 'id' }
    ) as Observable<TenantPayment[]>).pipe(
      map((payments) =>
        [...payments].sort((first, second) =>
          second.paymentDate.localeCompare(first.paymentDate)
        )
      )
    );
  }

  ngOnInit(): void {
    this.bills$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((bills) => this.bills = bills);
  }

  billCategory(bill: TenantBill): BillCategory {
    return getBillCategory(bill.category, bill.description);
  }

  descriptionPopupForBill(bill: TenantBill) {
    return getBillDescriptionPopup(this.billCategory(bill), bill.description);
  }

  openUtilityStatement(bill: TenantBill): void {
    if (this.billCategory(bill) !== 'Utilities') return;
    this.activeUtilityBill.set({
      id: bill.id,
      tenantName: bill.tenantName ?? this.currentTenantName,
      roomNumber: bill.roomNumber ?? '—',
      amount: bill.amount,
      amountPaid: Math.max(bill.amountPaid ?? 0, 0),
      balanceDue: this.billBalanceDue(bill),
      dueDate: bill.dueDate,
      status: this.billStatus(bill),
      description: bill.description,
      lastPaymentDate: bill.lastPaymentDate,
      createdAt: bill.createdAt,
      overdueSurcharge: this.billConfiguredOverdueSurcharge(bill),
      overdueSurchargeApplied: this.billDisplayedOverdueSurcharge(bill) > 0,
      utilityDetails: bill.utilityDetails
    });
  }

  billOriginalAmount(bill: TenantBill): number {
    return Math.max(Number(bill.amount ?? 0), 0);
  }

  billConfiguredOverdueSurcharge(bill: TenantBill): number {
    return normalizeOverdueSurchargeAmount(bill.overdueSurcharge);
  }

  billDisplayedOverdueSurcharge(bill: TenantBill): number {
    return displayedOverdueSurcharge(bill);
  }

  isBillSurchargeApplicable(bill: TenantBill): boolean {
    return this.billDisplayedOverdueSurcharge(bill) > 0;
  }

  billTotalDue(bill: TenantBill): number {
    return effectiveBillTotalDue(bill);
  }

  billBalanceDue(bill: TenantBill): number {
    return effectiveBillBalanceDue(bill);
  }

  billStatus(bill: TenantBill): TenantBill['status'] {
    const amountPaid = Math.max(bill.amountPaid ?? 0, 0);
    const balanceDue = this.billBalanceDue(bill);
    const effectiveTotal = this.billTotalDue(bill);
    if (effectiveTotal <= 0 || balanceDue <= 0) {
      return 'Paid';
    }
    if (isDateAfterDueDate(bill.dueDate) && balanceDue > 0) {
      return 'Overdue';
    }
    if (amountPaid > 0 && balanceDue > 0) {
      return 'Partially Paid';
    }
    return 'Unpaid';
  }
}
