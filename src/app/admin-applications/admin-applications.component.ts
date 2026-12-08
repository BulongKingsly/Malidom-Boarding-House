import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService, RoomVisitation, TenantApplication } from '../auth.service';

@Component({
  selector: 'app-admin-applications',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-applications.component.html',
  styleUrls: ['./admin-applications.component.css']
})
export class AdminApplicationsComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  activeTab: 'applications' | 'visitations' = 'applications';
  applications: TenantApplication[] = [];
  visitations: RoomVisitation[] = [];
  sortOrder: 'newest' | 'oldest' | 'pending-first' = 'newest';
  statusMessage = '';
  statusIsError = false;
  selectedApplication: TenantApplication | null = null;
  selectedVisitation: RoomVisitation | null = null;
  processingApplicationId: string | null = null;
  processingVisitationId: string | null = null;

  decisionMode: 'approve' | 'reject' | null = null;
  decisionApplication: TenantApplication | null = null;
  decisionRemark = '';
  decisionError = '';

  visitationDecisionTarget: RoomVisitation | null = null;
  visitationDecisionAction: 'Confirmed' | 'Declined' | null = null;
  visitationDecisionNote = '';

  ngOnInit(): void {
    this.authService.applications$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((applications) => {
        this.applications = applications;
        if (this.selectedApplication) {
          this.selectedApplication = applications.find(
            (application) => application.id === this.selectedApplication?.id
          ) ?? null;
        }
        if (this.decisionApplication) {
          this.decisionApplication = applications.find(
            (application) => application.id === this.decisionApplication?.id
          ) ?? null;
          if (!this.decisionApplication) {
            this.decisionMode = null;
            this.decisionRemark = '';
            this.decisionError = '';
          }
        }
      });

    if (this.authService.visitations$) {
      this.authService.visitations$
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((visitations) => {
          this.visitations = visitations;
          if (this.selectedVisitation) {
            this.selectedVisitation = visitations.find(
              (item) => item.id === this.selectedVisitation?.id
            ) ?? null;
          }
          if (this.visitationDecisionTarget) {
            this.visitationDecisionTarget = visitations.find(
              (item) => item.id === this.visitationDecisionTarget?.id
            ) ?? null;
            if (!this.visitationDecisionTarget) {
              this.visitationDecisionAction = null;
              this.visitationDecisionNote = '';
            }
          }
        });
    }
  }

  loadApplications(): void {
    this.applications = this.authService.getApplications();
  }

  get sortedApplications(): TenantApplication[] {
    return [...this.applications].sort((first, second) => {
      if (this.sortOrder === 'pending-first') {
        const statusRank = (status: TenantApplication['status']) =>
          status === 'Pending' || status === 'Under Review' ? 0 : 1;
        const rankDiff = statusRank(first.status) - statusRank(second.status);
        if (rankDiff !== 0) {
          return rankDiff;
        }
      }
      const firstTime = this.getSubmittedTimestamp(first.submittedAt);
      const secondTime = this.getSubmittedTimestamp(second.submittedAt);
      if (firstTime !== secondTime) {
        return this.sortOrder === 'oldest'
          ? firstTime - secondTime
          : secondTime - firstTime;
      }
      return (first.fullname ?? '').localeCompare(second.fullname ?? '');
    });
  }

  get pendingApplicationsCount(): number {
    return this.applications.filter(
      (app) => app.status === 'Pending' || app.status === 'Under Review'
    ).length;
  }

  get pendingVisitationsCount(): number {
    return this.visitations.filter((visit) => visit.status === 'Pending').length;
  }

  get sortedVisitations(): RoomVisitation[] {
    return [...this.visitations].sort((first, second) => {
      if (this.sortOrder === 'pending-first') {
        const rank = (status: RoomVisitation['status']) => (status === 'Pending' ? 0 : 1);
        const rankDiff = rank(first.status) - rank(second.status);
        if (rankDiff !== 0) {
          return rankDiff;
        }
      }
      const firstTime = this.getSubmittedTimestamp(first.submittedAt);
      const secondTime = this.getSubmittedTimestamp(second.submittedAt);
      if (firstTime !== secondTime) {
        return this.sortOrder === 'oldest'
          ? firstTime - secondTime
          : secondTime - firstTime;
      }
      return (first.fullname ?? '').localeCompare(second.fullname ?? '');
    });
  }

  selectVisitation(visit: RoomVisitation): void {
    this.selectedVisitation = visit;
  }

  closeVisitationDetails(): void {
    this.selectedVisitation = null;
  }

  openVisitationDecision(visit: RoomVisitation, action: 'Confirmed' | 'Declined'): void {
    if (this.processingVisitationId !== null) {
      return;
    }
    this.selectedVisitation = null;
    this.visitationDecisionTarget = visit;
    this.visitationDecisionAction = action;
    this.visitationDecisionNote = '';
  }

  closeVisitationDecision(): void {
    if (this.processingVisitationId !== null) {
      return;
    }
    this.visitationDecisionTarget = null;
    this.visitationDecisionAction = null;
    this.visitationDecisionNote = '';
  }

  async confirmVisitationDecision(): Promise<void> {
    const visit = this.visitationDecisionTarget;
    const action = this.visitationDecisionAction;
    if (!visit || !action || this.processingVisitationId !== null) {
      return;
    }

    this.statusMessage = '';
    this.processingVisitationId = visit.id;
    try {
      const result = await this.authService.decideRoomVisitation(
        visit.id,
        action,
        this.visitationDecisionNote.trim()
      );
      this.statusMessage = result.message;
      this.statusIsError = !result.success;
      this.visitationDecisionTarget = null;
      this.visitationDecisionAction = null;
      this.visitationDecisionNote = '';
    } finally {
      this.processingVisitationId = null;
    }
  }

  async markVisitationCompleted(visit: RoomVisitation): Promise<void> {
    if (this.processingVisitationId !== null) {
      return;
    }
    this.statusMessage = '';
    this.processingVisitationId = visit.id;
    try {
      const result = await this.authService.decideRoomVisitation(visit.id, 'Completed');
      this.statusMessage = result.message;
      this.statusIsError = !result.success;
    } finally {
      this.processingVisitationId = null;
    }
  }

  async deleteVisitation(visit: RoomVisitation): Promise<void> {
    if (this.processingVisitationId !== null) {
      return;
    }
    if (!window.confirm(`Delete the room visitation request from ${visit.fullname}?`)) {
      return;
    }
    this.statusMessage = '';
    this.processingVisitationId = visit.id;
    try {
      const result = await this.authService.deleteRoomVisitation(visit.id);
      this.statusMessage = result.message;
      this.statusIsError = !result.success;
    } finally {
      this.processingVisitationId = null;
    }
  }

  submittedAtForDisplay(value: unknown): Date | string | number | null {
    if (value instanceof Date || typeof value === 'string' || typeof value === 'number') {
      return value;
    }
    if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
      return value.toDate();
    }
    return null;
  }

  private getSubmittedTimestamp(value: unknown): number {
    if (value instanceof Date) {
      return value.getTime();
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === 'string') {
      const parsed = Date.parse(value);
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') {
      return value.toMillis();
    }
    return 0;
  }

  selectApplication(application: TenantApplication): void {
    this.selectedApplication = application;
  }

  closeApplicationDetails(): void {
    this.selectedApplication = null;
  }

  openApproveModal(application: TenantApplication): void {
    if (this.processingApplicationId !== null) {
      return;
    }
    this.selectedApplication = null;
    this.decisionMode = 'approve';
    this.decisionApplication = application;
    this.decisionRemark = '';
    this.decisionError = '';
  }

  openRejectModal(application: TenantApplication): void {
    if (this.processingApplicationId !== null) {
      return;
    }
    this.selectedApplication = null;
    this.decisionMode = 'reject';
    this.decisionApplication = application;
    this.decisionRemark = '';
    this.decisionError = '';
  }

  closeDecisionModal(): void {
    if (this.processingApplicationId !== null) {
      return;
    }
    this.decisionMode = null;
    this.decisionApplication = null;
    this.decisionRemark = '';
    this.decisionError = '';
  }

  get competingPendingCount(): number {
    const target = this.decisionApplication;
    if (!target || this.decisionMode !== 'approve') {
      return 0;
    }
    const targetRoom = this.extractRoomNumber(target.preferredRoom);
    if (!targetRoom) {
      return 0;
    }
    return this.applications.filter((candidate) =>
      candidate.id !== target.id &&
      (candidate.status === 'Pending' || candidate.status === 'Under Review') &&
      this.extractRoomNumber(candidate.preferredRoom) === targetRoom
    ).length;
  }

  get canConfirmDecision(): boolean {
    if (!this.decisionApplication || !this.decisionMode || this.processingApplicationId !== null) {
      return false;
    }
    if (this.decisionMode === 'reject') {
      return this.decisionRemark.trim().length > 0;
    }
    return true;
  }

  async confirmDecision(): Promise<void> {
    const application = this.decisionApplication;
    const mode = this.decisionMode;
    if (!application || !mode || this.processingApplicationId !== null) {
      return;
    }

    const trimmedRemark = this.decisionRemark.trim();
    if (mode === 'reject' && !trimmedRemark) {
      this.decisionError = 'Please enter a reason for rejecting this application.';
      return;
    }

    this.decisionError = '';
    this.statusMessage = '';
    this.processingApplicationId = application.id;
    try {
      if (mode === 'approve') {
        const result = await this.authService.approveApplication(
          application.id,
          application.email,
          trimmedRemark
        );
        this.statusMessage = result.message;
        this.statusIsError = !result.success || !result.passwordSetupEmailSent || result.smsFailureCount > 0;
      } else {
        const result = await this.authService.rejectApplication(
          application.id,
          trimmedRemark
        );
        this.statusMessage = result.message;
        this.statusIsError = !result.success ||
          ['failed', 'refunded', 'invalid-phone', 'provider-rejected', 'provider-error'].includes(result.smsStatus);
      }
      this.decisionMode = null;
      this.decisionApplication = null;
      this.decisionRemark = '';
    } finally {
      this.processingApplicationId = null;
    }
  }

  async deleteApplication(application: TenantApplication): Promise<void> {
    const approvedNotice = application.status === 'Approved'
      ? ' The tenant account, tenant record, and lease will not be deleted.'
      : '';
    if (!window.confirm(`Delete the application for ${application.fullname}?${approvedNotice}`)) {
      return;
    }

    this.statusMessage = '';
    this.processingApplicationId = application.id;
    try {
      const result = await this.authService.deleteApplication(application.id);
      this.statusMessage = result.message;
      this.statusIsError = !result.success;
    } finally {
      this.processingApplicationId = null;
    }
  }

  private extractRoomNumber(preferredRoom?: string): string {
    if (!preferredRoom) {
      return '';
    }
    return preferredRoom.match(/\d+/)?.[0] ?? '';
  }
}
