import { Injectable, inject } from '@angular/core';
import { Firestore } from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import { NotificationService } from './notification.service';
import { RequestActivity } from './request-activity';
import { SyncedCollection } from './synced-collection';
import { Tenant, TenantService } from './tenant-management/tenant.service';

export type TransferStatus = 'Pending' | 'Approved' | 'Rejected';

export interface TransferRequest {
  id: string;
  tenantEmail: string;
  tenantName: string;
  /** Id of the matching record in the tenants list, if one exists. */
  tenantRecordId?: string;
  occupants: number;
  currentRoom: string;
  requestedRoom: string;
  reason: string;
  status: TransferStatus;
  createdAt: string;
  decidedAt?: string;
  decidedBy?: string;
  remarks?: string;
  statusHistory?: RequestActivity[];
  /** True once the tenant's room assignment was actually changed. */
  executed?: boolean;
}

export interface AvailableRoom {
  number: number;
  roomType?: string;
  remainingCapacity: number;
}

export interface TransferResult {
  success: boolean;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class TransferService {
  private readonly tenantService = inject(TenantService);
  private readonly notifications = inject(NotificationService);
  private readonly store = new SyncedCollection<TransferRequest>(
    inject(Firestore, { optional: true }),
    'transferRequests',
    'mbhms_transfer_requests',
    'tenantEmail',
    (email) => email.trim().toLowerCase()
  );

  readonly requests$: Observable<TransferRequest[]> = this.store.items$.pipe(
    map((items) => [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  );

  forTenant$(email: string): Observable<TransferRequest[]> {
    const key = email.trim().toLowerCase();
    return this.requests$.pipe(map((items) => items.filter((item) => item.tenantEmail === key)));
  }

  findTenantRecord(email: string): Tenant | undefined {
    const key = email.trim().toLowerCase();
    return this.tenantService
      .getTenantsSnapshot()
      .find((tenant) => tenant.email.trim().toLowerCase() === key);
  }

  /** Rooms this tenant could move into right now (exists, not under maintenance, enough free slots). */
  getAvailableRooms(currentRoom: string, occupants: number): AvailableRoom[] {
    const needed = Math.max(occupants, 1);
    return this.tenantService
      .getRoomsSnapshot()
      .filter((room) => String(room.number) !== String(currentRoom) && room.status !== 'maintenance')
      .map((room) => ({
        number: room.number,
        roomType: room.roomType,
        remainingCapacity: this.remainingCapacity(room.number)
      }))
      .filter((room) => room.remainingCapacity >= needed)
      .sort((a, b) => a.number - b.number);
  }

  submit(input: {
    tenantEmail: string;
    tenantName: string;
    currentRoom: string;
    requestedRoom: string;
    reason: string;
  }): TransferResult {
    const email = input.tenantEmail.trim().toLowerCase();
    const currentRoom = input.currentRoom.trim();
    const requestedRoom = input.requestedRoom.trim();
    const reason = input.reason.trim();

    if (!currentRoom) {
      return { success: false, message: 'Please enter the room you currently live in.' };
    }
    if (!requestedRoom) {
      return { success: false, message: 'Please choose the room you want to move to.' };
    }
    if (reason.length < 10) {
      return { success: false, message: 'Please give a reason (at least 10 characters).' };
    }

    const hasPending = this.store.snapshot.some(
      (item) => item.tenantEmail === email && item.status === 'Pending'
    );
    if (hasPending) {
      return {
        success: false,
        message: 'You already have a pending transfer request. Wait for a decision before sending another.'
      };
    }

    const record = this.findTenantRecord(email);
    const occupants = Math.max(record?.numberOfOccupants ?? 1, 1);

    const check = this.validateTarget(currentRoom, requestedRoom, occupants);
    if (!check.success) {
      return check;
    }

    const createdAt = new Date().toISOString();
    const request: TransferRequest = {
      id: `trf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      tenantEmail: email,
      tenantName: input.tenantName || record?.name || email,
      tenantRecordId: record?.id,
      occupants,
      currentRoom,
      requestedRoom,
      reason,
      status: 'Pending',
      createdAt,
      statusHistory: [{
        status: 'Pending',
        updatedAt: createdAt,
        actor: 'Tenant',
        message: 'Transfer request submitted'
      }]
    };
    this.store.upsert(request);

    this.notifications.notifyAdmins({
      title: 'New room transfer request',
      message: `${request.tenantName} asked to move from Room ${currentRoom} to Room ${requestedRoom}.`,
      type: 'requests',
      link: '/admin/transfers'
    });

    return { success: true, message: `Transfer request for Room ${requestedRoom} sent. You'll be notified once it is reviewed.` };
  }

  approve(id: string, adminName: string, remarks?: string): TransferResult {
    const request = this.store.snapshot.find((item) => item.id === id);
    if (!request) {
      return { success: false, message: 'Request not found.' };
    }
    if (request.status !== 'Pending') {
      return { success: false, message: `This request was already ${request.status.toLowerCase()}.` };
    }

    // Availability can change between submission and approval, so check again now.
    const check = this.validateTarget(request.currentRoom, request.requestedRoom, request.occupants);
    if (!check.success) {
      return {
        success: false,
        message: `Can't approve: ${check.message} You can reject the request instead.`
      };
    }

    const record = request.tenantRecordId
      ? this.tenantService.getTenantsSnapshot().find((tenant) => tenant.id === request.tenantRecordId)
      : this.findTenantRecord(request.tenantEmail);

    let executed = false;
    if (record) {
      this.tenantService.updateTenant(record.id, { roomNumber: request.requestedRoom });
      executed = true;
    }

    const decidedAt = new Date().toISOString();
    const updatedRequest: TransferRequest = {
      ...request,
      status: 'Approved',
      decidedAt,
      decidedBy: adminName,
      remarks: remarks?.trim() || undefined,
      executed,
      statusHistory: [
        ...(request.statusHistory ?? []),
        {
          status: 'Approved',
          updatedAt: decidedAt,
          actor: 'Admin',
          message: remarks?.trim() || (executed ? 'Room transfer approved and completed' : 'Room transfer approved')
        }
      ]
    };
    this.store.upsert(updatedRequest);

    this.notifications.notifyTenant(request.tenantEmail, {
      title: 'Room transfer approved',
      message: `Your request to move to Room ${request.requestedRoom} was approved.${remarks?.trim() ? ` Note: ${remarks.trim()}` : ''}`,
      type: 'requests',
      link: '/tenant/requests'
    });

    return {
      success: true,
      message: executed
        ? `Approved. ${request.tenantName} is now assigned to Room ${request.requestedRoom}.`
        : `Approved, but no tenant record matches ${request.tenantEmail}, so the room assignment was not changed. Update it manually under Tenants.`
    };
  }

  reject(id: string, adminName: string, remarks?: string): TransferResult {
    const request = this.store.snapshot.find((item) => item.id === id);
    if (!request) {
      return { success: false, message: 'Request not found.' };
    }
    if (request.status !== 'Pending') {
      return { success: false, message: `This request was already ${request.status.toLowerCase()}.` };
    }
    if (!remarks?.trim()) {
      return { success: false, message: 'Please add a short reason so the tenant knows why.' };
    }

    const decidedAt = new Date().toISOString();
    this.store.upsert({
      ...request,
      status: 'Rejected',
      decidedAt,
      decidedBy: adminName,
      remarks: remarks.trim(),
      executed: false,
      statusHistory: [
        ...(request.statusHistory ?? []),
        {
          status: 'Rejected',
          updatedAt: decidedAt,
          actor: 'Admin',
          message: remarks.trim()
        }
      ]
    });

    this.notifications.notifyTenant(request.tenantEmail, {
      title: 'Room transfer declined',
      message: `Your request to move to Room ${request.requestedRoom} was declined. Reason: ${remarks.trim()}`,
      type: 'requests',
      link: '/tenant/requests'
    });

    return { success: true, message: 'Request rejected and the tenant was notified.' };
  }

  /** Free slots in a room, counted from the live tenant list (not the cached room counter). */
  private remainingCapacity(roomNumber: number): number {
    const capacity = this.tenantService.getRoomCapacitySummary(roomNumber).maxOccupancyCapacity;
    const occupied = this.tenantService
      .getTenantsSnapshot()
      .filter((tenant) => Number.parseInt(tenant.roomNumber, 10) === roomNumber && tenant.status !== 'inactive')
      .reduce((total, tenant) => total + Math.max(tenant.numberOfOccupants ?? 1, 1), 0);
    return Math.max(capacity - occupied, 0);
  }

  private validateTarget(currentRoom: string, requestedRoom: string, occupants: number): TransferResult {
    const roomNumber = Number.parseInt(requestedRoom, 10);
    const room = this.tenantService.getRoomsSnapshot().find((entry) => entry.number === roomNumber);

    if (!room) {
      return { success: false, message: `Room ${requestedRoom} does not exist.` };
    }
    if (String(room.number) === String(currentRoom).trim()) {
      return { success: false, message: 'You already live in that room.' };
    }
    if (room.status === 'maintenance') {
      return { success: false, message: `Room ${requestedRoom} is under maintenance.` };
    }
    if (this.remainingCapacity(roomNumber) < occupants) {
      return { success: false, message: `Room ${requestedRoom} doesn't have enough free space for ${occupants} occupant${occupants === 1 ? '' : 's'}.` };
    }
    return { success: true, message: 'OK' };
  }
}
