import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  input,
  OnDestroy,
  output,
  ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { UtilityBillStatementData } from './utility-bill.model';

@Component({
  selector: 'app-utility-bill-statement',
  imports: [CommonModule],
  templateUrl: './utility-bill-statement.component.html',
  styleUrl: './utility-bill-statement.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UtilityBillStatementComponent implements OnDestroy {
  readonly bill = input.required<UtilityBillStatementData>();
  readonly closed = output<void>();

  @ViewChild('statementPrint')
  private statementPrint?: ElementRef<HTMLElement>;

  get billNumber(): string {
    return `UTIL-${this.bill().id.slice(0, 8).toUpperCase()}`;
  }

  get statementTitle(): string {
    const type = this.bill().utilityDetails?.utilityType;
    if (type === 'water') return 'Water Bill Statement';
    if (type === 'electricity') return 'Electricity Bill Statement';
    return 'Utility Bill Statement';
  }

  get isFlatWaterBill(): boolean {
    const details = this.bill().utilityDetails;
    return Boolean(details && details.utilityType === 'water');
  }

  get flatWaterAmount(): number {
    const details = this.bill().utilityDetails;
    if (!details || details.utilityType !== 'water') {
      return 0;
    }
    return Math.max(0, Number(details.waterAmount ?? details.roomTotalAmount ?? this.bill().amount));
  }

  get electricityUnits(): number {
    const details = this.bill().utilityDetails;
    return details
      ? Math.max(0, details.electricityCurrentReading - details.electricityPreviousReading)
      : 0;
  }

  get hasSharedElectricityBreakdown(): boolean {
    const details = this.bill().utilityDetails;
    if (!details || this.isFlatWaterBill) {
      return false;
    }
    const vatc = Number(details.vatcAmount ?? 0);
    const fc = Number(details.fcAmount ?? 0);
    const rooms = Number(details.sharedRoomCount ?? 0);
    return rooms >= 1 && (vatc > 0 || fc > 0);
  }

  get sharedElectricityCharge(): number {
    const details = this.bill().utilityDetails;
    if (!details) return 0;
    const perRoom = Number(details.sharedChargePerRoom ?? details.additionalCharges ?? 0);
    return Math.max(0, Number.isFinite(perRoom) ? perRoom : 0);
  }

  get configuredSurcharge(): number {
    const fromBill = Number(this.bill().overdueSurcharge ?? 0);
    const fromDetails = Number(this.bill().utilityDetails?.lateSurchargeAmount ?? 0);
    return Math.max(0, Number.isFinite(fromBill) && fromBill > 0 ? fromBill : fromDetails);
  }

  get isSurchargeApplied(): boolean {
    return this.bill().overdueSurchargeApplied === true && this.configuredSurcharge > 0;
  }

  get hasLineItems(): boolean {
    const details = this.bill().utilityDetails;
    if (!details) return false;
    return this.isFlatWaterBill
      || details.waterUnits > 0
      || this.electricityUnits > 0
      || this.hasSharedElectricityBreakdown
      || details.additionalCharges > 0;
  }

  @HostListener('window:beforeprint')
  onBeforePrint(): void {
    this.preparePrintHost();
  }

  @HostListener('window:afterprint')
  onAfterPrint(): void {
    this.cleanupPrintHost();
  }

  ngOnDestroy(): void {
    this.cleanupPrintHost();
  }

  print(): void {
    this.preparePrintHost();
    window.print();
  }

  private preparePrintHost(): void {
    const source = this.statementPrint?.nativeElement;
    if (!source || typeof document === 'undefined') {
      return;
    }
    this.cleanupPrintHost();
    const printRoot = document.createElement('div');
    printRoot.id = 'utility-print-root';
    printRoot.appendChild(source.cloneNode(true));
    document.body.appendChild(printRoot);
    document.body.classList.add('printing-utility-statement');
  }

  private cleanupPrintHost(): void {
    if (typeof document === 'undefined') {
      return;
    }
    document.body.classList.remove('printing-utility-statement');
    document.getElementById('utility-print-root')?.remove();
  }
}
