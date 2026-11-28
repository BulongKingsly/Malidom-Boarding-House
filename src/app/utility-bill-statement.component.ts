import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UtilityBillStatementData } from './utility-bill.model';

@Component({
  selector: 'app-utility-bill-statement',
  imports: [CommonModule],
  templateUrl: './utility-bill-statement.component.html',
  styleUrl: './utility-bill-statement.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UtilityBillStatementComponent {
  readonly bill = input.required<UtilityBillStatementData>();
  readonly closed = output<void>();

  get billNumber(): string {
    return `UTIL-${this.bill().id.slice(0, 8).toUpperCase()}`;
  }

  get electricityUnits(): number {
    const details = this.bill().utilityDetails;
    return details
      ? Math.max(0, details.electricityCurrentReading - details.electricityPreviousReading)
      : 0;
  }

  print(): void {
    window.print();
  }
}
