import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TenantService, Tenant, Room } from '../tenant-management/tenant.service';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-lease-management',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './lease-management.component.html',
  styleUrls: ['./lease-management.component.css']
})
export class LeaseManagementComponent implements OnInit {
  tenants: Tenant[] = [];
  rooms: Room[] = [];
  leaseWarnings: Tenant[] = [];
  selectedTenant: Tenant | null = null;
  leaseEditingTenant: Tenant | null = null;
  leaseDraft = {
    startDate: '',
    endDate: '',
    monthlyRent: 0,
    advanceRentMonths: 1,
    securityDepositMonths: 1
  };
  leaseError = '';
  isSavingLease = false;
  nonRenewalBusyTenantId: string | null = null;
  nonRenewalFeedback = '';
  nonRenewalError = '';
  revokingTenantId: string | null = null;
  pendingLeaseFeedback = '';
  pendingLeaseError = '';
  selectedRoom: Room | null = null;
  constructor(private tenantService: TenantService) {}

  ngOnInit(): void {
    this.tenantService.tenants$.subscribe(tenants => {
      this.tenants = tenants;
      this.leaseWarnings = tenants.filter((tenant) => {
        const daysRemaining = this.getDaysRemaining(tenant.leaseEndDate);
        return tenant.status === 'active' && !this.isPendingLease(tenant) &&
          daysRemaining >= 0 && daysRemaining <= 45;
      });
    });

    this.tenantService.rooms$.subscribe(rooms => {
      this.rooms = rooms;
    });
  }

  get pendingLeaseTenants(): Tenant[] {
    return this.tenants.filter((tenant) =>
      tenant.status === 'active' && this.isPendingLease(tenant)
    );
  }

  get activeLeaseTenants(): Tenant[] {
    return this.tenants.filter((tenant) =>
      tenant.status === 'active' && !this.isPendingLease(tenant)
    );
  }

  get occupiedCount(): number {
    return this.rooms.filter((room) =>
      room.status !== 'maintenance' && !this.tenantService.isRoomAvailable(room)
    ).length;
  }

  get vacantCount(): number {
    return this.rooms.filter((room) => this.tenantService.isRoomAvailable(room)).length;
  }

  get maintenanceCount(): number {
    return this.rooms.filter(r => r.status === 'maintenance').length;
  }

  get estimatedSecurityDepositAmount(): number {
    return Math.round(
      this.leaseDraft.monthlyRent * this.leaseDraft.securityDepositMonths * 100
    ) / 100;
  }

  get filteredRooms(): Room[] {
    return [...this.rooms].sort((first, second) => first.number - second.number);
  }

  roomStatus(room: Room): Room['status'] {
    if (room.status === 'maintenance') {
      return 'maintenance';
    }
    return this.tenantService.isRoomAvailable(room) ? 'vacant' : 'occupied';
  }

  roomCapacity(room: Room): number {
    return this.tenantService.getRoomCapacity(room);
  }

  isRoomListedUpcoming(room: Room): boolean {
    return this.tenantService.isRoomUpcomingAvailable(room);
  }

  isWithinNonRenewalWindow(tenant: Tenant): boolean {
    const days = this.getDaysRemaining(tenant.leaseEndDate);
    return tenant.status === 'active' &&
      !this.isPendingLease(tenant) &&
      Number.isFinite(days) &&
      days >= 0 &&
      days <= 45;
  }

  async toggleNonRenewalListing(tenant: Tenant): Promise<void> {
    if (this.nonRenewalBusyTenantId) {
      return;
    }
    const nextState = !tenant.leaseRenewalDeclined;
    this.nonRenewalBusyTenantId = tenant.id;
    this.nonRenewalFeedback = '';
    this.nonRenewalError = '';
    try {
      await this.tenantService.setLeaseNonRenewalListing(tenant, nextState);
      this.nonRenewalFeedback = nextState
        ? `Room ${tenant.roomNumber} is now posted on the landing page as available by ${tenant.leaseEndDate}.`
        : `Upcoming non-renewal listing removed for ${tenant.name} (Room ${tenant.roomNumber}).`;
    } catch (error) {
      this.nonRenewalError = error instanceof Error
        ? error.message
        : 'Could not update the lease non-renewal listing.';
    } finally {
      this.nonRenewalBusyTenantId = null;
    }
  }

  get tenantsInSelectedRoom(): Tenant[] {
    if (!this.selectedRoom) {
      return [];
    }
    return this.tenants.filter((tenant) =>
      Number.parseInt(tenant.roomNumber, 10) === this.selectedRoom?.number &&
      tenant.status !== 'inactive'
    );
  }

  get selectedRoomOccupantCount(): number {
    return this.tenantsInSelectedRoom.reduce(
      (total, tenant) => total + (tenant.numberOfOccupants ?? 1),
      0
    );
  }

  monthlyRent(room: Room): number {
    return room.monthlyRent ?? this.tenantService.getCalculatedRent({
      roomType: room.roomType,
      roomNumber: room.number
    });
  }

  openRoomDetails(room: Room): void {
    this.selectedRoom = room;
  }

  closeRoomDetails(): void {
    this.selectedRoom = null;
  }

  isPendingLease(tenant: Tenant): boolean {
    return tenant.leaseStatus === 'pending' || !tenant.leaseStartDate || !tenant.leaseEndDate;
  }

  getComplianceDaysElapsed(tenant: Tenant): number {
    const rawDate = (tenant.approvedAt || tenant.registeredDate || '').slice(0, 10);
    const start = this.parseDateOnly(rawDate);
    const today = this.parseDateOnly(this.getTodayDateString());
    if (!start || !today) {
      return 0;
    }
    return Math.max(0, Math.round((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  }

  isPastComplianceDeadline(tenant: Tenant): boolean {
    return this.getComplianceDaysElapsed(tenant) >= 3;
  }

  getComplianceDeadlineLabel(tenant: Tenant): string {
    const elapsed = this.getComplianceDaysElapsed(tenant);
    if (elapsed >= 3) {
      return `Past 3-day deadline (${elapsed}d)`;
    }
    const remaining = 3 - elapsed;
    return `${remaining} day${remaining === 1 ? '' : 's'} left`;
  }

  async revokePendingLease(tenant: Tenant): Promise<void> {
    if (this.revokingTenantId) {
      return;
    }
    const confirmed = window.confirm(
      `Revoke approval and delete ${tenant.name}'s account for Room ${tenant.roomNumber}? ` +
      `Their application will be marked rejected and waitlisted applicants for Room ${tenant.roomNumber} will reopen.`
    );
    if (!confirmed) {
      return;
    }

    this.revokingTenantId = tenant.id;
    this.pendingLeaseFeedback = '';
    this.pendingLeaseError = '';
    try {
      await this.tenantService.deleteTenant(tenant.id);
      this.pendingLeaseFeedback =
        `${tenant.name}'s pending approval was revoked, their account deleted, and Room ${tenant.roomNumber} reopened for waitlisted applicants.`;
    } catch (error) {
      this.pendingLeaseError = error instanceof Error
        ? error.message
        : 'Could not revoke this pending lease. Please try again.';
    } finally {
      this.revokingTenantId = null;
    }
  }

  renewLease(tenant: Tenant): void {
    if (!this.canRenewLease(tenant)) {
      return;
    }
    this.openLeaseEditor(tenant);
  }

  openLeaseEditor(tenant: Tenant): void {
    this.leaseEditingTenant = tenant;
    const pending = this.isPendingLease(tenant);
    const room = this.rooms.find((entry) =>
      entry.number === Number.parseInt(tenant.roomNumber, 10)
    );
    const occupantCount = room
      ? this.tenantService.getCurrentRoomOccupants(room.number)
      : 0;
    const rentAmount = room?.monthlyRent ?? tenant.rentAmount;
    const tenantOccupants = tenant.numberOfOccupants ?? 1;
    this.leaseDraft = {
      startDate: tenant.leaseStartDate || tenant.desiredMoveInDate || '',
      endDate: tenant.leaseEndDate || '',
      monthlyRent: pending && room && occupantCount > 0
        ? this.tenantService.calculateRoomChargeShare(room, rentAmount, 0, tenantOccupants)
        : tenant.rentAmount,
      advanceRentMonths: 1,
      securityDepositMonths: tenant.securityDepositMonths ?? 1
    };
    this.leaseError = '';
  }

  closeLeaseEditor(): void {
    if (this.isSavingLease) {
      return;
    }
    this.leaseEditingTenant = null;
    this.leaseError = '';
  }

  async saveLeaseDetails(): Promise<void> {
    const tenant = this.leaseEditingTenant;
    if (!tenant || this.isSavingLease) {
      return;
    }
    if (!this.getDateOnly(this.leaseDraft.startDate) ||
        !this.getDateOnly(this.leaseDraft.endDate) ||
        this.leaseDraft.endDate < this.leaseDraft.startDate) {
      this.leaseError = 'Enter a valid start date and an end date on or after the start date.';
      return;
    }
    if (!Number.isFinite(this.leaseDraft.monthlyRent) ||
        this.leaseDraft.monthlyRent < 0 ||
        !Number.isInteger(this.leaseDraft.advanceRentMonths) ||
        this.leaseDraft.advanceRentMonths < 1 ||
        !Number.isInteger(this.leaseDraft.securityDepositMonths) ||
        this.leaseDraft.securityDepositMonths < 0) {
      this.leaseError = 'Enter a non-negative monthly rent, at least one whole month of advance rent, and a non-negative whole number of deposit months.';
      return;
    }

    this.leaseError = '';
    this.isSavingLease = true;
    try {
      await this.tenantService.saveLeaseDetails(tenant.id, {
        leaseStartDate: this.leaseDraft.startDate,
        leaseEndDate: this.leaseDraft.endDate,
        rentAmount: this.leaseDraft.monthlyRent,
        advanceRentMonths: this.leaseDraft.advanceRentMonths,
        securityDepositMonths: this.leaseDraft.securityDepositMonths
      });
      this.leaseEditingTenant = null;
    } catch (error) {
      console.error(`Lease for tenant ${tenant.id} could not be saved:`, error);
      this.leaseError = error instanceof Error
        ? error.message
        : 'Lease details could not be saved. Please try again.';
    } finally {
      this.isSavingLease = false;
    }
  }

  viewLease(tenant: Tenant): void {
    this.selectedTenant = tenant;
  }

  closeModal(): void {
    this.selectedTenant = null;
  }

  getDaysRemaining(endDate: string): number {
    const end = this.parseDateOnly(endDate);
    const today = this.parseDateOnly(this.getTodayDateString());
    if (!end || !today) {
      return Number.NaN;
    }
    return Math.round((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }

  isLeaseExpired(tenant: Tenant): boolean {
    const endDate = this.getDateOnly(tenant.leaseEndDate);
    return endDate !== null && endDate < this.getTodayDateString();
  }

  canRenewLease(tenant: Tenant): boolean {
    return tenant.status === 'active' && !this.isPendingLease(tenant) && this.isLeaseExpired(tenant);
  }

  private getTodayDateString(): string {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${today.getFullYear()}-${month}-${day}`;
  }

  private getDateOnly(value: string): string | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return null;
    }
    const parsedDate = this.parseDateOnly(value);
    return parsedDate && parsedDate.toISOString().slice(0, 10) === value ? value : null;
  }

  private parseDateOnly(value: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
      return null;
    }
    const [, year, month, day] = match;
    const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    return parsed.getUTCFullYear() === Number(year) &&
      parsed.getUTCMonth() === Number(month) - 1 &&
      parsed.getUTCDate() === Number(day)
      ? parsed
      : null;
  }
}
