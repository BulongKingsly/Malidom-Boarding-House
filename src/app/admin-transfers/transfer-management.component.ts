import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../auth.service';
import { TransferRequest, TransferService, TransferStatus } from '../transfer.service';

type Filter = 'Pending' | 'All' | TransferStatus;

@Component({
  selector: 'app-transfer-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './transfer-management.component.html'
})
export class TransferManagementComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly transferService = inject(TransferService);
  private readonly destroyRef = inject(DestroyRef);

  readonly filters: Filter[] = ['Pending', 'Approved', 'Rejected', 'All'];
  filter: Filter = 'Pending';
  requests: TransferRequest[] = [];

  /** Remarks typed per request id. */
  remarks: Record<string, string> = {};
  /** Feedback shown under a request after an action. */
  feedback: Record<string, { text: string; error: boolean }> = {};
  processingId: string | null = null;

  ngOnInit(): void {
    this.transferService.requests$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((requests) => (this.requests = requests));
  }

  get visible(): TransferRequest[] {
    return this.filter === 'All' ? this.requests : this.requests.filter((r) => r.status === this.filter);
  }

  count(filter: Filter): number {
    return filter === 'All' ? this.requests.length : this.requests.filter((r) => r.status === filter).length;
  }

  async approve(request: TransferRequest): Promise<void> {
    if (this.processingId) {
      return;
    }
    this.processingId = request.id;
    try {
      const result = await this.transferService.approve(request.id, this.adminName(), this.remarks[request.id]);
      this.feedback[request.id] = { text: result.message, error: !result.success };
    } finally {
      this.processingId = null;
    }
  }

  reject(request: TransferRequest): void {
    const result = this.transferService.reject(request.id, this.adminName(), this.remarks[request.id]);
    this.feedback[request.id] = { text: result.message, error: !result.success };
  }

  statusClasses(status: string): string {
    switch (status) {
      case 'Approved':
        return 'bg-green-50 text-green-700';
      case 'Rejected':
        return 'bg-red-50 text-red-700';
      default:
        return 'bg-yellow-50 text-yellow-700';
    }
  }

  private adminName(): string {
    return this.auth.getCurrentUser()?.fullname || 'Administrator';
  }
}
