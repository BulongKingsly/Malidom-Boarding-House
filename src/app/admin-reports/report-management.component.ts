import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TenantReport, TenantReportService, TenantReportStatus } from '../tenant-report.service';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-report-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './report-management.component.html',
  styleUrls: ['./report-management.component.css']
})
export class ReportManagementComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  reports: TenantReport[] = [];
  activeFilter = 'all';
  statusFilter = 'all';
  readonly reportStatuses: TenantReportStatus[] = [
    'Pending',
    'Under Review',
    'In Progress',
    'Needs Information',
    'Approved',
    'Rejected',
    'Resolved'
  ];
  decisionReplies: Record<string, string> = {};
  reportStatusDrafts: Record<string, TenantReportStatus> = {};
  approvedLeaseEndDates: Record<string, string> = {};
  decisionError: Record<string, string> = {};
  reconciliationError = '';
  reportPendingDelete: TenantReport | null = null;
  deleteError = '';
  private readonly authService = inject(AuthService);

  constructor(private readonly tenantReportService: TenantReportService) {}

  ngOnInit(): void {
    this.tenantReportService.reports$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((reports) => {
        this.reports = reports;
        reports.forEach((report) => {
          this.reportStatusDrafts[report.id] ??= report.status;
        });
        reports
          .filter((report) => report.type === 'Lease Renewal')
          .forEach((report) => {
            if (!this.approvedLeaseEndDates[report.id] && report.requestedLeaseEndDate) {
              this.approvedLeaseEndDates[report.id] = report.requestedLeaseEndDate;
            }
          });
      });
    void this.authService.reconcileBillingExtensions()
      .then(({ updatedCount }) => {
        this.reconciliationError = '';
        if (updatedCount > 0) {
          console.info(`Reconciled ${updatedCount} approved billing extension(s).`);
        }
      })
      .catch((error: unknown) => {
        console.error('Approved billing extensions could not be reconciled:', error);
        this.reconciliationError =
          'Some approved billing extensions could not be synchronized. Refresh and try again, or contact support.';
      });
  }

  get pendingCount(): number {
    return this.reports.filter((report) => report.status === 'Pending').length;
  }

  get underReviewCount(): number {
    return this.reports.filter((report) => report.status === 'Under Review').length;
  }

  get resolvedCount(): number {
    return this.reports.filter((report) => report.status === 'Resolved' || report.status === 'Approved').length;
  }

  get filteredReports(): TenantReport[] {
    const sortedReports = [...this.reports].sort((first, second) =>
      second.date.localeCompare(first.date)
    );
    return sortedReports
      .filter((report) =>
        this.activeFilter === 'all' || report.type.toLowerCase() === this.activeFilter
      )
      .filter((report) => this.statusFilter === 'all' || report.status === this.statusFilter);
  }

  get sortedReports(): TenantReport[] {
    return [...this.reports].sort((first, second) =>
      second.date.localeCompare(first.date)
    );
  }

  reportNumber(report: TenantReport): number {
    const index = this.sortedReports.findIndex((item) => item.id === report.id);
    return index >= 0 ? index + 1 : 1;
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'Pending':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      case 'Under Review':
      case 'In Progress':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Needs Information':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'Approved':
      case 'Resolved':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'Rejected':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-gray-50 text-gray-600 border-gray-200';
    }
  }

  getPriorityColor(priority: string): string {
    return priority === 'High'
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-blue-50 text-blue-700 border-blue-200';
  }

  async updateStatus(report: TenantReport, newStatus: TenantReportStatus): Promise<void> {
    const reply = (this.decisionReplies[report.id] ?? '').trim();
    if (newStatus === 'Needs Information' && !reply) {
      this.decisionError[report.id] = 'Add a message explaining what information is needed.';
      return;
    }
    try {
      await this.tenantReportService.updateStatus(report, newStatus, reply);
      this.decisionError[report.id] = '';
      this.decisionReplies[report.id] = '';
    } catch (error) {
      console.error('Tenant report update could not be saved:', error);
      this.decisionError[report.id] = error instanceof Error
        ? error.message
        : 'The report update could not be saved. Please try again.';
    }
  }

  saveStatusUpdate(report: TenantReport): Promise<void> {
    return this.updateStatus(report, this.reportStatusDrafts[report.id] ?? report.status);
  }

  async decideExtension(
    report: TenantReport,
    status: 'Approved' | 'Rejected'
  ): Promise<void> {
    const reply = (this.decisionReplies[report.id] ?? '').trim();
    if (!reply) {
      this.decisionError[report.id] = 'Add a reply before accepting or rejecting.';
      return;
    }
    this.decisionError[report.id] = '';
    try {
      await this.tenantReportService.decideBillingExtension(report, status, reply);
    } catch (error) {
      console.error('Billing extension decision could not be saved:', error);
      this.decisionError[report.id] = 'The decision could not be saved. Please try again.';
    }
  }

  minimumRenewalEndDate(report: TenantReport): string {
    const currentEndDate = report.currentLeaseEndDate;
    if (!currentEndDate || !/^\d{4}-\d{2}-\d{2}$/.test(currentEndDate)) {
      return '';
    }
    const nextDay = new Date(`${currentEndDate}T00:00:00.000Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    return nextDay.toISOString().slice(0, 10);
  }

  async decideLeaseRenewal(
    report: TenantReport,
    status: 'Approved' | 'Rejected'
  ): Promise<void> {
    const approvedLeaseEndDate = this.approvedLeaseEndDates[report.id] ?? '';
    const minimumEndDate = this.minimumRenewalEndDate(report);
    if (status === 'Approved' &&
        (!minimumEndDate || !/^\d{4}-\d{2}-\d{2}$/.test(approvedLeaseEndDate) ||
          approvedLeaseEndDate < minimumEndDate)) {
      this.decisionError[report.id] =
        'Choose an approved end date after the tenant’s current lease end date.';
      return;
    }

    this.decisionError[report.id] = '';
    try {
      await this.tenantReportService.decideLeaseRenewal(
        report,
        status,
        approvedLeaseEndDate,
        this.decisionReplies[report.id] ?? ''
      );
    } catch (error) {
      console.error('Lease renewal decision could not be saved:', error);
      this.decisionError[report.id] = 'The decision could not be saved. Please try again.';
    }
  }

  requestDelete(report: TenantReport): void {
    this.reportPendingDelete = report;
    this.deleteError = '';
  }

  cancelDelete(): void {
    this.reportPendingDelete = null;
    this.deleteError = '';
  }

  async confirmDelete(): Promise<void> {
    if (!this.reportPendingDelete) return;
    const report = this.reportPendingDelete;
    try {
      await this.tenantReportService.deleteReport(report.id);
      this.reports = this.reports.filter((item) => item.id !== report.id);
      this.cancelDelete();
    } catch (error) {
      console.error('Tenant report could not be deleted:', error);
      this.deleteError = 'The report could not be deleted. Please try again.';
    }
  }
}
