import { Component, DestroyRef, OnInit, inject } from '@angular/core';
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
import { Observable, of } from 'rxjs';
import { AuthService } from '../auth.service';
import { MaintenanceRequest, MaintenanceService } from '../maintenance.service';
import { NotificationService } from '../notification.service';
import { RequestActivity } from '../request-activity';
import { TenantReport, TenantReportService } from '../tenant-report.service';
import { Tenant, TenantService } from '../tenant-management/tenant.service';
import { AvailableRoom, TransferRequest, TransferService } from '../transfer.service';

type RequestType =
  | 'Maintenance Request'
  | 'Complaint Report'
  | 'Room Transfer Request'
  | 'Billing Extension Request'
  | 'Lease Renewal Request'
  | 'Property Damage Incident Report';

interface PayableBill {
  id: string;
  amount: number;
  amountPaid?: number;
  balanceDue?: number;
  category?: string;
  dueDate: string;
}

interface RequestHistoryEntry {
  id: string;
  source: 'report' | 'maintenance' | 'transfer';
  type: string;
  title: string;
  details: string;
  status: string;
  date: string;
  dateLabel?: string;
  reply?: string;
  tenantResponse?: string;
  photos?: string[];
  activity: RequestActivity[];
  report?: TenantReport;
  maintenanceRequest?: MaintenanceRequest;
}

@Component({
  selector: 'app-tenant-requests',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tenant-requests.component.html',
  styleUrls: ['./tenant-requests.component.css']
})
export class TenantRequestsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly transferService = inject(TransferService);
  private readonly maintenanceService = inject(MaintenanceService);
  private readonly tenantReportService = inject(TenantReportService);
  private readonly notificationService = inject(NotificationService);
  private readonly tenantService = inject(TenantService);
  private readonly destroyRef = inject(DestroyRef);

  readonly requestTypes: RequestType[] = [
    'Maintenance Request',
    'Complaint Report',
    'Room Transfer Request',
    'Billing Extension Request',
    'Lease Renewal Request',
    'Property Damage Incident Report'
  ];
  readonly historyTypeOptions = [
    { value: 'all', label: 'All request/report types' },
    { value: 'Maintenance Request', label: 'Maintenance Request' },
    { value: 'Complaint', label: 'Complaint Report' },
    { value: 'Room Transfer Request', label: 'Room Transfer Request' },
    { value: 'Billing Extension', label: 'Billing Extension Request' },
    { value: 'Lease Renewal', label: 'Lease Renewal Request' },
    { value: 'Property Damage Incident', label: 'Property Damage Incident Report' }
  ];
  readonly today = new Date();
  selectedType: RequestType | '' = '';
  historyTypeFilter = 'all';
  historySearchQuery = '';

  maintenanceType = 'Plumbing';
  maintenanceDetails = '';
  maintenancePhotos: File[] = [];
  complaintTitle = '';
  complaintText = '';
  complaintPhotos: File[] = [];
  currentRoom = '';
  currentRoomLocked = false;
  requestedRoom = '';
  transferReason = '';
  availableRooms: AvailableRoom[] = [];
  myTransfers: TransferRequest[] = [];
  maintenanceRequests: MaintenanceRequest[] = [];
  myReports: TenantReport[] = [];
  payableBills: PayableBill[] = [];
  selectedBillIds = new Set<string>();
  extensionDate = '';
  extensionReason = '';
  requestedLeaseEndDate = '';
  damageLocation = '';
  incidentDate = '';
  damageDescription = '';
  damagePhotos: File[] = [];
  formMessage = '';
  formError = false;
  isSubmitting = false;
  tenantResponses: Record<string, string> = {};
  responsePhotos: Record<string, File[]> = {};
  responseErrors: Record<string, string> = {};
  respondingTo: Record<string, boolean> = {};

  private occupants = 1;
  private email = '';
  private name = '';
  private room = '';
  private tenantId = '';
  tenantRecord?: Tenant;
  private bills$: Observable<PayableBill[]> = of([]);
  private cachedReports: TenantReport[] | null = null;
  private cachedMaintenanceRequests: MaintenanceRequest[] | null = null;
  private cachedTransfers: TransferRequest[] | null = null;
  private historyEntriesCache: RequestHistoryEntry[] = [];

  get hasPendingTransfer(): boolean {
    return this.myTransfers.some((request) => request.status === 'Pending');
  }

  get hasPendingLeaseRenewal(): boolean {
    return this.myReports.some((report) =>
      report.type === 'Lease Renewal' &&
      (report.status === 'Pending' || report.status === 'Under Review')
    );
  }

  get canRequestLeaseRenewal(): boolean {
    if (!this.tenantRecord || this.tenantRecord.status !== 'active' ||
        !this.tenantRecord.leaseEndDate || this.hasPendingLeaseRenewal) {
      return false;
    }
    const leaseEnd = Date.parse(`${this.tenantRecord.leaseEndDate}T00:00:00Z`);
    if (!Number.isFinite(leaseEnd)) return false;
    const today = new Date();
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.floor((leaseEnd - todayUtc) / 86_400_000) <= 45;
  }

  get minimumRenewalEndDate(): string {
    if (!this.tenantRecord?.leaseEndDate) return '';
    const nextDay = new Date(`${this.tenantRecord.leaseEndDate}T00:00:00.000Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    return nextDay.toISOString().slice(0, 10);
  }

  get historyEntries(): RequestHistoryEntry[] {
    if (this.cachedReports === this.myReports &&
        this.cachedMaintenanceRequests === this.maintenanceRequests &&
        this.cachedTransfers === this.myTransfers) {
      return this.historyEntriesCache;
    }

    this.cachedReports = this.myReports;
    this.cachedMaintenanceRequests = this.maintenanceRequests;
    this.cachedTransfers = this.myTransfers;
    const reports = this.myReports.map((report): RequestHistoryEntry => {
      let details = report.description;
      if (report.type === 'Billing Extension') {
        details = [
          report.billCategory ? `Bill: ${report.billCategory}` : '',
          report.requestedDueDate ? `Requested due date: ${report.requestedDueDate}` : '',
          report.decidedAt ? `Decision date: ${report.decidedAt}` : '',
          report.description
        ].filter(Boolean).join('\n');
      } else if (report.type === 'Lease Renewal') {
        details = [
          report.currentLeaseEndDate ? `Current lease end: ${report.currentLeaseEndDate}` : '',
          report.requestedLeaseEndDate ? `Requested lease end: ${report.requestedLeaseEndDate}` : '',
          report.approvedLeaseEndDate ? `Approved lease end: ${report.approvedLeaseEndDate}` : '',
          report.decidedAt ? `Decision date: ${report.decidedAt}` : ''
        ].filter(Boolean).join('\n');
      } else if (report.type === 'Property Damage Incident') {
        details = [
          report.incidentDate ? `Incident date: ${report.incidentDate}` : '',
          report.description
        ].filter(Boolean).join('\n');
      }
      return {
        id: report.id,
        source: 'report',
        type: report.type,
        title: report.subject,
        details,
        status: report.status,
        date: report.updatedAt ?? report.date,
        reply: report.reply,
        tenantResponse: report.tenantResponse,
        photos: report.imageUrls,
        report,
        activity: report.statusHistory ?? [{
          status: 'Pending',
          updatedAt: report.date,
          actor: 'Tenant',
          message: 'Request submitted'
        }]
      };
    });

    this.historyEntriesCache = [
      ...reports,
      ...this.maintenanceRequests.map((request): RequestHistoryEntry => ({
        id: `maintenance-${request.id}`,
        source: 'maintenance',
        type: 'Maintenance Request',
        title: request.title,
        details: request.description,
        status: request.status,
        date: request.updated,
        dateLabel: 'Updated',
        photos: request.imageUrls,
        reply: request.reply,
        tenantResponse: request.tenantResponse,
        maintenanceRequest: request,
        activity: request.statusHistory ?? [{
          status: request.status,
          updatedAt: request.updated,
          actor: 'Tenant',
          message: 'Request submitted'
        }]
      })),
      ...this.myTransfers.map((request): RequestHistoryEntry => ({
        id: request.id,
        source: 'transfer',
        type: 'Room Transfer Request',
        title: `Room ${request.currentRoom} to Room ${request.requestedRoom}`,
        details: request.reason,
        status: request.status,
        date: request.decidedAt ?? request.createdAt,
        reply: request.remarks,
        activity: request.statusHistory ?? [
          {
            status: 'Pending',
            updatedAt: request.createdAt,
            actor: 'Tenant',
            message: 'Transfer request submitted'
          },
          ...(request.decidedAt ? [{
            status: request.status,
            updatedAt: request.decidedAt,
            actor: 'Admin' as const,
            message: request.remarks
          }] : [])
        ]
      }))
    ].sort((first, second) => second.date.localeCompare(first.date));
    return this.historyEntriesCache;
  }

  get filteredHistoryEntries(): RequestHistoryEntry[] {
    const search = this.historySearchQuery.trim().toLowerCase();
    return this.historyEntries.filter((entry) => {
      const matchesType = this.historyTypeFilter === 'all' ||
        entry.type === this.historyTypeFilter;
      if (!matchesType) return false;
      if (!search) return true;

      const searchableText = [
        entry.type,
        entry.title,
        entry.details,
        entry.status,
        entry.reply ?? '',
        entry.tenantResponse ?? '',
        ...entry.activity.map((event) => `${event.status} ${event.actor} ${event.message ?? ''}`)
      ].join(' ').toLowerCase();
      return searchableText.includes(search);
    });
  }

  trackHistoryEntry(_index: number, entry: RequestHistoryEntry): string {
    return entry.id;
  }

  async respondToInformation(entry: RequestHistoryEntry): Promise<void> {
    const response = (this.tenantResponses[entry.id] ?? '').trim();
    const photos = this.responsePhotos[entry.id] ?? [];
    if (!response && photos.length === 0) {
      this.responseErrors[entry.id] = 'Enter a response or attach at least one photo.';
      return;
    }
    if (response.length > 2000) {
      this.responseErrors[entry.id] = 'Your response must be 2000 characters or fewer.';
      return;
    }

    this.respondingTo[entry.id] = true;
    this.responseErrors[entry.id] = '';
    try {
      if (entry.report) {
        await this.tenantReportService.respondToInformation(entry.report, response, photos);
      } else if (entry.maintenanceRequest) {
        await this.maintenanceService.respondToInformation(
          entry.maintenanceRequest,
          response,
          photos
        );
      } else {
        throw new Error('This request does not accept additional information.');
      }
      this.tenantResponses[entry.id] = '';
      this.responsePhotos[entry.id] = [];
    } catch (error) {
      console.error('Additional information could not be submitted:', error);
      this.responseErrors[entry.id] = error instanceof Error
        ? error.message
        : 'Your response could not be submitted. Please try again.';
    } finally {
      this.respondingTo[entry.id] = false;
    }
  }

  onResponsePhotosSelected(event: Event, entryId: string): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length > 8) {
      this.responseErrors[entryId] = 'Choose no more than 8 photos.';
      return;
    }
    const invalidFile = files.find((file) =>
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 20 * 1024 * 1024
    );
    if (invalidFile) {
      this.responseErrors[entryId] =
        'Choose JPG, PNG, or WebP photos no larger than 20 MB each.';
      return;
    }
    this.responsePhotos[entryId] = files;
    this.responseErrors[entryId] = '';
  }

  removeResponsePhoto(entryId: string, index: number): void {
    this.responsePhotos[entryId] = (this.responsePhotos[entryId] ?? [])
      .filter((_, photoIndex) => photoIndex !== index);
  }

  get selectedBillsTotal(): number {
    return this.payableBills
      .filter((bill) => this.selectedBillIds.has(bill.id))
      .reduce((total, bill) => total + this.billBalance(bill), 0);
  }

  ngOnInit(): void {
    const user = this.auth.getCurrentUser();
    this.email = user?.email ?? '';
    this.name = user?.fullname ?? '';
    this.tenantId = user?.id ?? '';

    this.tenantService.tenants$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((tenants) => {
        const key = this.email.trim().toLowerCase();
        this.tenantRecord = tenants.find((tenant) =>
          tenant.email.trim().toLowerCase() === key
        );
        if (this.tenantRecord) {
          this.room = this.tenantRecord.roomNumber;
          this.currentRoom = this.tenantRecord.roomNumber;
          this.damageLocation = this.tenantRecord.roomNumber;
          this.currentRoomLocked = true;
          this.occupants = Math.max(this.tenantRecord.numberOfOccupants ?? 1, 1);
          this.name = this.name || this.tenantRecord.name;
          this.refreshRooms();
        }
      });

    this.refreshRooms();
    this.transferService
      .forTenant$(this.email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((requests) => {
        this.myTransfers = requests;
        this.refreshRooms();
      });

    this.maintenanceService.requests$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((requests) => {
        this.maintenanceRequests = requests;
      });

    this.tenantReportService.reports$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((reports) => this.myReports = reports);

    if (this.firestore && this.tenantId) {
      this.bills$ = collectionData(
        query(collection(this.firestore, 'bills'), where('tenantId', '==', this.tenantId)),
        { idField: 'id' }
      ) as Observable<PayableBill[]>;
      this.bills$
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((bills) => {
          this.payableBills = bills
            .filter((bill) => this.billBalance(bill) > 0)
            .sort((first, second) => first.dueDate.localeCompare(second.dueDate));
          this.selectedBillIds = new Set(
            [...this.selectedBillIds].filter((id) =>
              this.payableBills.some((bill) => bill.id === id)
            )
          );
        });
    }
  }

  onTypeChange(): void {
    this.formMessage = '';
    if (this.selectedType === 'Billing Extension Request' && !this.extensionDate) {
      const date = new Date();
      date.setDate(date.getDate() + 15);
      this.extensionDate = date.toISOString().slice(0, 10);
    }
    if (this.selectedType === 'Lease Renewal Request' &&
        !this.requestedLeaseEndDate && this.tenantRecord?.leaseEndDate) {
      const [year, month, day] = this.tenantRecord.leaseEndDate.split('-').map(Number);
      const targetMonth = month - 1 + 12;
      const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
      this.requestedLeaseEndDate = new Date(
        Date.UTC(year, targetMonth, Math.min(day, lastDay))
      ).toISOString().slice(0, 10);
    }
  }

  refreshRooms(): void {
    this.availableRooms = this.transferService.getAvailableRooms(this.currentRoom, this.occupants);
    if (this.requestedRoom &&
        !this.availableRooms.some((room) => String(room.number) === this.requestedRoom)) {
      this.requestedRoom = '';
    }
  }

  billBalance(bill: PayableBill): number {
    return Math.max(0, bill.balanceDue ?? (bill.amount - (bill.amountPaid ?? 0)));
  }

  toggleBill(bill: PayableBill): void {
    const nextSelection = new Set(this.selectedBillIds);
    if (nextSelection.has(bill.id)) {
      nextSelection.delete(bill.id);
    } else {
      nextSelection.add(bill.id);
    }
    this.selectedBillIds = nextSelection;
  }

  onPhotosSelected(event: Event, category: 'maintenance' | 'complaint' | 'damage'): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length > 8) {
      this.setFormError('Choose no more than 8 photos.');
      input.value = '';
      return;
    }
    const invalidFile = files.find((file) =>
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 20 * 1024 * 1024
    );
    if (invalidFile) {
      this.setFormError('Choose JPG, PNG, or WebP photos no larger than 20 MB each.');
      input.value = '';
      return;
    }
    if (category === 'maintenance') this.maintenancePhotos = files;
    else if (category === 'complaint') this.complaintPhotos = files;
    else this.damagePhotos = files;
    this.formMessage = '';
  }

  removePhoto(category: 'maintenance' | 'complaint' | 'damage', index: number): void {
    if (category === 'maintenance') {
      this.maintenancePhotos = this.maintenancePhotos.filter((_, photoIndex) => photoIndex !== index);
    } else if (category === 'complaint') {
      this.complaintPhotos = this.complaintPhotos.filter((_, photoIndex) => photoIndex !== index);
    } else {
      this.damagePhotos = this.damagePhotos.filter((_, photoIndex) => photoIndex !== index);
    }
  }

  async submitSelectedRequest(): Promise<void> {
    if (!this.selectedType || this.isSubmitting) return;
    this.formMessage = '';
    this.formError = false;

    try {
      this.isSubmitting = true;
      await this.refreshTenantIdentity();
      switch (this.selectedType) {
        case 'Maintenance Request':
          await this.submitMaintenance();
          break;
        case 'Complaint Report':
          await this.submitComplaint();
          break;
        case 'Room Transfer Request':
          this.submitTransfer();
          break;
        case 'Billing Extension Request':
          await this.submitBillingExtension();
          break;
        case 'Lease Renewal Request':
          await this.submitLeaseRenewal();
          break;
        case 'Property Damage Incident Report':
          await this.submitDamageReport();
          break;
      }
    } catch (error) {
      console.error(`${this.selectedType} could not be submitted:`, error);
      this.setFormError(
        error instanceof Error
          ? error.message
          : 'Your request could not be submitted. Please try again.'
      );
    } finally {
      this.isSubmitting = false;
    }
  }

  private async submitMaintenance(): Promise<void> {
    if (this.maintenanceDetails.trim().length < 5) {
      this.setFormError('Please describe the issue (at least 5 characters).');
      return;
    }
    await this.maintenanceService.submit({
      tenant: this.name,
      tenantEmail: this.email,
      tenantId: this.tenantId,
      room: this.room || this.currentRoom,
      title: this.maintenanceType,
      description: this.maintenanceDetails.trim(),
      priority: this.maintenanceType === 'Electrical' ? 'High' : 'Medium',
      photos: this.maintenancePhotos
    });
    this.notificationService.notifyAdmins({
      title: 'New maintenance request',
      message: `${this.name} submitted a ${this.maintenanceType.toLowerCase()} maintenance request for Room ${this.room || this.currentRoom}.`,
      type: 'requests',
      link: '/admin/maintenance'
    });
    this.maintenanceDetails = '';
    this.maintenancePhotos = [];
    this.setSuccess(`Maintenance request for ${this.maintenanceType} submitted.`);
  }

  private async refreshTenantIdentity(): Promise<void> {
    const user = await this.auth.getCurrentUserWhenReady();
    if (!user || user.role !== 'tenant') {
      throw new Error('Sign in with your tenant account to submit a request or report.');
    }

    this.email = user.email.trim().toLowerCase();
    this.tenantId = user.id;
    this.name = user.fullname || this.name || this.tenantRecord?.name || this.email;
    this.room = this.tenantRecord?.roomNumber || this.room || this.currentRoom;
  }

  private async submitComplaint(): Promise<void> {
    if (!this.complaintTitle.trim() || !this.complaintText.trim()) {
      this.setFormError('Please fill in both the title and the message.');
      return;
    }
    await this.tenantReportService.submitWithPhotos({
      tenant: this.name,
      tenantEmail: this.email,
      tenantId: this.tenantId,
      room: this.room || this.currentRoom,
      subject: this.complaintTitle.trim(),
      description: this.complaintText.trim(),
      photos: this.complaintPhotos
    });
    this.notificationService.notifyAdmins({
      title: 'New complaint report',
      message: `${this.name} submitted a complaint report: ${this.complaintTitle.trim()}.`,
      type: 'requests',
      link: '/admin/reports'
    });
    this.complaintTitle = '';
    this.complaintText = '';
    this.complaintPhotos = [];
    this.setSuccess('Your complaint report was submitted.');
  }

  private submitTransfer(): void {
    const result = this.transferService.submit({
      tenantEmail: this.email,
      tenantName: this.name,
      currentRoom: this.currentRoom,
      requestedRoom: this.requestedRoom,
      reason: this.transferReason
    });
    if (!result.success) {
      this.setFormError(result.message);
      return;
    }
    this.requestedRoom = '';
    this.transferReason = '';
    this.setSuccess(result.message);
  }

  private async submitBillingExtension(): Promise<void> {
    if (!this.tenantRecord || !this.email || !this.tenantId) {
      this.setFormError('Unable to identify your tenant account.');
      return;
    }
    if (!this.extensionDate) {
      this.setFormError('Choose a requested due date.');
      return;
    }
    if (this.extensionReason.trim().length < 10) {
      this.setFormError('Enter a reason of at least 10 characters.');
      return;
    }
    if (this.selectedBillIds.size === 0) {
      this.setFormError('Select at least one bill.');
      return;
    }

    const selectedBills = this.payableBills.filter((bill) => this.selectedBillIds.has(bill.id));
    try {
      await Promise.all(selectedBills.map((bill) =>
        this.tenantReportService.submit({
          tenant: this.name,
          tenantEmail: this.email,
          tenantId: this.tenantId,
          room: this.room,
          subject: `Billing extension: ${bill.category || 'Bill'}`,
          description: `Reason: ${this.extensionReason.trim()}`,
          billId: bill.id,
          billCategory: bill.category || 'Bill',
          requestedDueDate: this.extensionDate
        }, 'Billing Extension')
      ));
    } catch (error) {
      console.error('Billing extension requests could not be submitted:', error);
      throw error;
    }

    selectedBills.forEach((bill) => this.notificationService.notifyAdmins({
      title: 'Billing extension request',
      message: `${this.name} requested an extension for ${bill.category || 'Bill'} to ${this.extensionDate}.`,
      type: 'bills',
      link: '/admin/reports'
    }));
    this.extensionReason = '';
    this.selectedBillIds = new Set();
    this.setSuccess('Your billing extension request was submitted.');
  }

  private async submitLeaseRenewal(): Promise<void> {
    if (!this.canRequestLeaseRenewal) {
      this.setFormError(
        this.hasPendingLeaseRenewal
          ? 'You already have a lease renewal request waiting for review.'
          : 'Lease renewal requests can be submitted within 45 days of your lease end date.'
      );
      return;
    }
    if (!this.requestedLeaseEndDate ||
        this.requestedLeaseEndDate < this.minimumRenewalEndDate) {
      this.setFormError('Choose a new lease end date after your current lease end date.');
      return;
    }
    await this.tenantReportService.submitLeaseRenewal(this.requestedLeaseEndDate);
    this.notificationService.notifyAdmins({
      title: 'Lease renewal request',
      message: `${this.name} requested to renew their lease through ${this.requestedLeaseEndDate}.`,
      type: 'requests',
      link: '/admin/reports'
    });
    this.setSuccess('Your lease renewal request was sent to management.');
  }

  private async submitDamageReport(): Promise<void> {
    if (!this.tenantId || !this.email || !this.damageLocation.trim()) {
      this.setFormError('Enter the location or room for the incident.');
      return;
    }
    if (!this.isValidDate(this.incidentDate)) {
      this.setFormError('Choose a valid incident date.');
      return;
    }
    if (this.incidentDate > this.today.toISOString().slice(0, 10)) {
      this.setFormError('The incident date cannot be in the future.');
      return;
    }
    if (!this.damageDescription.trim()) {
      this.setFormError('Describe the property damage incident.');
      return;
    }
    await this.tenantReportService.submitPropertyDamage({
      tenant: this.name,
      tenantEmail: this.email,
      tenantId: this.tenantId,
      room: this.damageLocation.trim(),
      incidentDate: this.incidentDate,
      description: this.damageDescription.trim(),
      photos: this.damagePhotos
    });
    this.notificationService.notifyAdmins({
      title: 'Property damage incident report',
      message: `${this.name} submitted a property damage incident report for ${this.damageLocation.trim()}.`,
      type: 'requests',
      link: '/admin/reports'
    });
    this.damageDescription = '';
    this.damagePhotos = [];
    this.setSuccess('Your property damage incident report was submitted.');
  }

  statusClasses(status: string): string {
    switch (status) {
      case 'Approved':
      case 'Resolved':
        return 'bg-green-50 text-green-700';
      case 'Rejected':
        return 'bg-red-50 text-red-700';
      case 'Under Review':
      case 'In Progress':
        return 'bg-blue-50 text-blue-700';
      case 'Needs Information':
        return 'bg-orange-50 text-orange-700';
      default:
        return 'bg-yellow-50 text-yellow-700';
    }
  }

  private setFormError(message: string): void {
    this.formError = true;
    this.formMessage = message;
  }

  private setSuccess(message: string): void {
    this.formError = false;
    this.formMessage = message;
  }

  private isValidDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
}
