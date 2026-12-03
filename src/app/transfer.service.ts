import { Injectable, inject } from '@angular/core';
import { Firestore, doc, runTransaction } from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import { NotificationService } from './notification.service';
import { RequestActivity } from './request-activity';
import { SyncedCollection } from './synced-collection';
import { RoomType, Tenant, TenantService } from './tenant-management/tenant.service';

class TransferTransactionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransferTransactionError';
  }
}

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
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly tenantService = inject(TenantService);
  private readonly notifications = inject(NotificationService);
  private readonly store = new SyncedCollection<TransferRequest>(
    this.firestore,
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

  async approve(id: string, adminName: string, remarks?: string): Promise<TransferResult> {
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

    const decidedAt = new Date().toISOString();
    const trimmedRemarks = remarks?.trim() || undefined;
    let executed = false;

    if (this.firestore) {
      try {
        const txResult = await this.approveInTransaction(
          this.firestore,
          request,
          record,
          adminName,
          decidedAt,
          trimmedRemarks
        );
        executed = txResult.executed;
        if (record && executed) {
          this.tenantService.applyServerTenantUpdate(record.id, {
            roomNumber: request.requestedRoom,
            roomType: txResult.targetRoomType,
            maxOccupancyCapacity: txResult.targetMaxCapacity
          });
        }
      } catch (error) {
        if (error instanceof TransferTransactionError) {
          return { success: false, message: error.message };
        }
        console.error('Room transfer approval transaction failed:', error);
        return {
          success: false,
          message: 'Room transfer could not be completed due to a database error. Please try again.'
        };
      }
    } else {
      if (record) {
        this.tenantService.updateTenant(record.id, { roomNumber: request.requestedRoom });
        executed = true;
      }
      const updatedRequest: TransferRequest = {
        ...request,
        status: 'Approved',
        decidedAt,
        decidedBy: adminName,
        remarks: trimmedRemarks,
        executed,
        statusHistory: [
          ...(request.statusHistory ?? []),
          {
            status: 'Approved',
            updatedAt: decidedAt,
            actor: 'Admin',
            message: trimmedRemarks || (executed ? 'Room transfer approved and completed' : 'Room transfer approved')
          }
        ]
      };
      this.store.upsert(updatedRequest);
    }

    this.notifications.notifyTenant(request.tenantEmail, {
      title: 'Room transfer approved',
      message: `Your request to move to Room ${request.requestedRoom} was approved.${trimmedRemarks ? ` Note: ${trimmedRemarks}` : ''}`,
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

  private async approveInTransaction(
    firestore: Firestore,
    request: TransferRequest,
    record: Tenant | undefined,
    adminName: string,
    decidedAt: string,
    trimmedRemarks: string | undefined
  ): Promise<{ executed: boolean; targetRoomType: RoomType; targetMaxCapacity: number }> {
    const requestedRoomId = request.requestedRoom.trim();
    const currentRoomId = request.currentRoom.trim();
    const requestedRoomNum = Number.parseInt(requestedRoomId, 10);
    const currentRoomNum = Number.parseInt(currentRoomId, 10);

    const transferRef = doc(firestore, 'transferRequests', request.id);
    const targetRoomRef = doc(firestore, 'rooms', requestedRoomId);
    const sourceRoomRef = currentRoomId && currentRoomId !== requestedRoomId
      ? doc(firestore, 'rooms', currentRoomId)
      : null;
    const tenantRef = record ? doc(firestore, 'tenants', record.id) : null;

    const liveTargetOccupants = this.tenantService
      .getTenantsSnapshot()
      .filter((tenant) =>
        tenant.id !== record?.id &&
        Number.parseInt(tenant.roomNumber, 10) === requestedRoomNum &&
        tenant.status !== 'inactive'
      )
      .reduce((total, tenant) => total + Math.max(tenant.numberOfOccupants ?? 1, 1), 0);

    const liveSourceRemaining = this.tenantService
      .getTenantsSnapshot()
      .filter((tenant) =>
        tenant.id !== record?.id &&
        Number.parseInt(tenant.roomNumber, 10) === currentRoomNum &&
        tenant.status !== 'inactive'
      )
      .reduce((total, tenant) => total + Math.max(tenant.numberOfOccupants ?? 1, 1), 0);

    return runTransaction(firestore, async (transaction) => {
      const [transferSnap, targetRoomSnap, sourceRoomSnap, tenantSnap] = await Promise.all([
        transaction.get(transferRef),
        transaction.get(targetRoomRef),
        sourceRoomRef ? transaction.get(sourceRoomRef) : Promise.resolve(null),
        tenantRef ? transaction.get(tenantRef) : Promise.resolve(null)
      ]);

      if (!transferSnap.exists()) {
        throw new TransferTransactionError('Request not found.');
      }
      const latestStatus = transferSnap.data()['status'];
      if (latestStatus !== 'Pending') {
        throw new TransferTransactionError(
          `This request was already ${String(latestStatus).toLowerCase()}.`
        );
      }
      if (!targetRoomSnap.exists()) {
        throw new TransferTransactionError(`Can't approve: Room ${requestedRoomId} does not exist.`);
      }

      const targetData = targetRoomSnap.data();
      if (targetData['status'] === 'maintenance') {
        throw new TransferTransactionError(
          `Can't approve: Room ${requestedRoomId} is under maintenance. You can reject the request instead.`
        );
      }

      const rawRoomType = targetData['roomType'];
      const targetRoomType: RoomType =
        rawRoomType === 'Single' || rawRoomType === 'Shared' || rawRoomType === 'Suite'
          ? rawRoomType
          : rawRoomType === 'Double'
            ? 'Shared'
            : (requestedRoomNum >= 201 ? 'Shared' : 'Single');
      const defaultCapacity = targetRoomType === 'Single' ? 1 : 4;
      const targetMaxCapacity = Math.max(
        1,
        Number(targetData['maxOccupancyCapacity'] ?? defaultCapacity)
      );
      const occupants = Math.max(
        1,
        Number(tenantSnap?.exists() ? tenantSnap.data()['numberOfOccupants'] : request.occupants) || 1
      );
      const currentTargetOccupants = Math.max(
        Number(targetData['currentOccupants'] ?? 0),
        liveTargetOccupants
      );

      if (currentTargetOccupants + occupants > targetMaxCapacity) {
        throw new TransferTransactionError(
          `Can't approve: Room ${requestedRoomId} doesn't have enough free space for ${occupants} occupant${occupants === 1 ? '' : 's'}. You can reject the request instead.`
        );
      }

      const executed = Boolean(tenantSnap?.exists() && tenantRef);
      if (executed && tenantRef && tenantSnap?.exists()) {
        transaction.update(tenantRef, {
          roomNumber: requestedRoomId,
          roomType: targetRoomType,
          maxOccupancyCapacity: targetMaxCapacity
        });

        transaction.update(targetRoomRef, {
          currentOccupants: currentTargetOccupants + occupants,
          status: 'occupied'
        });

        if (sourceRoomRef && sourceRoomSnap?.exists()) {
          const sourceData = sourceRoomSnap.data();
          const storedSourceRemaining = Math.max(
            0,
            Number(sourceData['currentOccupants'] ?? occupants) - occupants
          );
          const nextSourceOccupants = Math.max(storedSourceRemaining, liveSourceRemaining);
          const sourceUpdates: Record<string, unknown> = {
            currentOccupants: nextSourceOccupants
          };
          if (sourceData['status'] !== 'maintenance') {
            sourceUpdates['status'] = nextSourceOccupants > 0 ? 'occupied' : 'vacant';
          }
          transaction.update(sourceRoomRef, sourceUpdates);
        }
      }

      const existingHistory = Array.isArray(transferSnap.data()['statusHistory'])
        ? (transferSnap.data()['statusHistory'] as RequestActivity[])
        : (request.statusHistory ?? []);
      const nextHistory: RequestActivity[] = [
        ...existingHistory,
        {
          status: 'Approved',
          updatedAt: decidedAt,
          actor: 'Admin',
          message: trimmedRemarks || (executed ? 'Room transfer approved and completed' : 'Room transfer approved')
        }
      ];

      const transferUpdates: Record<string, unknown> = {
        status: 'Approved',
        decidedAt,
        decidedBy: adminName,
        executed,
        statusHistory: nextHistory
      };
      if (trimmedRemarks) {
        transferUpdates['remarks'] = trimmedRemarks;
      }
      transaction.update(transferRef, transferUpdates);

      return { executed, targetRoomType, targetMaxCapacity };
    });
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
