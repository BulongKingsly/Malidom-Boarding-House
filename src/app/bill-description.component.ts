import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  signal,
  ViewChild
} from '@angular/core';
import { DecimalPipe, NgIf } from '@angular/common';
import { BillCategory } from './billing-category';

@Component({
  selector: 'app-bill-description',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, NgIf],
  template: `
    <button
      type="button"
      class="description-trigger"
      [attr.aria-label]="'View description for ' + category()"
      [attr.aria-expanded]="isOpen()"
      (click)="open()">
      {{ category() }}
    </button>

    <dialog
      #descriptionDialog
      class="description-dialog"
      role="dialog"
      [attr.aria-label]="category() + ' description'"
      (click)="closeOnBackdrop($event)"
      (cancel)="isOpen.set(false)"
      (close)="isOpen.set(false)">
      <div class="description-heading">
        <div>
          <p class="description-eyebrow">Bill details</p>
          <h2>{{ category() }} description</h2>
        </div>
        <button type="button" class="close-button" autofocus (click)="close()">Close</button>
      </div>
      <p class="description-body">{{ description() }}</p>
      <div *ngIf="hasAmountDetails()" class="description-amounts" aria-label="Bill amount details">
        <div class="description-amount-row"><span>Original bill</span><strong>₱{{ originalAmount() ?? 0 | number:'1.2-2' }}</strong></div>
        <div class="description-amount-row"><span>Overdue surcharge</span><strong>₱{{ overdueSurcharge() ?? 0 | number:'1.2-2' }}</strong></div>
        <div class="description-amount-row description-amount-row--total"><span>Total amount due</span><strong>₱{{ totalAmountDue() ?? 0 | number:'1.2-2' }}</strong></div>
        <div *ngIf="balanceDue() !== undefined" class="description-amount-row"><span>Balance due</span><strong>₱{{ balanceDue() ?? 0 | number:'1.2-2' }}</strong></div>
        <div *ngIf="status()" class="description-amount-row"><span>Status</span><strong>{{ status() }}</strong></div>
        <p *ngIf="surchargeApplicable()" class="description-note">Surcharge applied because the bill is overdue and unpaid.</p>
        <p *ngIf="!surchargeApplicable() && (overdueSurcharge() ?? 0) > 0 && (balanceDue() ?? 0) > 0" class="description-note">Configured surcharge applies only if the bill remains unpaid after its due date.</p>
      </div>
    </dialog>
  `,
  styles: [`
    :host { display: inline-block; }

    .description-trigger,
    .close-button {
      border: 0;
      border-radius: 10px;
      cursor: pointer;
      font: inherit;
    }

    .description-trigger {
      background: transparent;
      color: inherit;
      padding: 2px 0;
      text-decoration: underline;
      text-decoration-color: #d6d3d1;
      text-underline-offset: 0.18em;
      font-weight: 500;
    }
    .description-trigger:hover { color: #9f1239; text-decoration-color: #9f1239; }

    .description-trigger:focus-visible,
    .close-button:focus-visible {
      outline: 2px solid #9f1239;
      outline-offset: 2px;
    }

    .description-dialog {
      background: #fff;
      border-radius: 18px;
      border: 1px solid #e7e5e4;
      box-shadow: 0 24px 50px rgba(28, 25, 23, 0.18);
      inset: 0;
      margin: auto;
      max-height: 70vh;
      max-width: 32rem;
      overflow-y: auto;
      padding: 18px 20px;
      position: fixed;
      width: min(calc(100vw - 2rem), 32rem);
    }

    .description-dialog::backdrop { background: rgba(28, 25, 23, 0.45); backdrop-filter: blur(2px); }

    .description-heading {
      align-items: flex-start;
      display: flex;
      gap: 1rem;
      justify-content: space-between;
    }

    .description-eyebrow {
      margin: 0 0 4px;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #9f1239;
    }

    .description-heading h2 {
      color: #111827;
      font-size: 1.05rem;
      font-weight: 700;
      margin: 0;
      letter-spacing: -0.01em;
    }

    .close-button {
      background: #fafaf9;
      border: 1px solid #d6d3d1;
      color: #44403c;
      flex: 0 0 auto;
      padding: 7px 12px;
      font-size: 0.85rem;
      font-weight: 600;
    }
    .close-button:hover { background: #f5f5f4; }

    .description-body {
      color: #57534e;
      line-height: 1.6;
      margin: 14px 0 0;
      overflow-wrap: anywhere;
      white-space: pre-wrap;
      font-size: 0.93rem;
    }
    .description-amounts { margin-top: 16px; padding-top: 14px; border-top: 1px solid #e7e5e4; display: grid; gap: 8px; }
    .description-amount-row { display: flex; justify-content: space-between; gap: 12px; font-size: 0.9rem; color: #44403c; }
    .description-amount-row--total { font-weight: 600; color: #111827; }
    .description-note { margin: 4px 0 0; font-size: 0.82rem; color: #57534e; }
  `]
})
export class BillDescriptionComponent {
  readonly category = input.required<BillCategory>();
  readonly description = input.required<string>();
  readonly originalAmount = input<number | undefined>(undefined);
  readonly overdueSurcharge = input<number | undefined>(undefined);
  readonly totalAmountDue = input<number | undefined>(undefined);
  readonly balanceDue = input<number | undefined>(undefined);
  readonly surchargeApplicable = input(false);
  readonly status = input<string | undefined>(undefined);
  readonly isOpen = signal(false);
  readonly hasAmountDetails = computed(() =>
    this.originalAmount() !== undefined ||
    this.overdueSurcharge() !== undefined ||
    this.totalAmountDue() !== undefined ||
    this.balanceDue() !== undefined ||
    !!this.status()
  );

  @ViewChild('descriptionDialog', { static: true })
  private descriptionDialog!: ElementRef<HTMLDialogElement>;

  open(): void {
    this.descriptionDialog.nativeElement.showModal();
    this.isOpen.set(true);
  }

  close(): void {
    if (this.descriptionDialog.nativeElement.open) {
      this.descriptionDialog.nativeElement.close();
    }
    this.isOpen.set(false);
  }

  closeOnBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }
}
