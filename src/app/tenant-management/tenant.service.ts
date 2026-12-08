import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import { Auth, onAuthStateChanged } from '@angular/fire/auth';
import { Functions, httpsCallable } from '@angular/fire/functions';
import {
  Firestore,
  collection,
  collectionData,
  deleteField,
  doc,
  getDoc,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where
} from '@angular/fire/firestore';
import { BehaviorSubject, Observable, Subscription } from 'rxjs';

function getDeletionError(error: unknown, recordType: 'tenant' | 'room'): Error {
  const fallbackMessage =
    `The ${recordType} could not be deleted because Firebase did not return a valid response. ` +
    `Confirm the delete Cloud Function is deployed and accessible, then try again.`;
  if (typeof error !== 'object' || error === null) {
    return new Error(fallbackMessage);
  }

  const callableError = error as { code?: unknown; message?: unknown };
  if (typeof callableError.code === 'string' && callableError.code.startsWith('functions/')) {
    if (['functions/internal', 'functions/unavailable', 'functions/deadline-exceeded']
      .includes(callableError.code)) {
      return new Error(fallbackMessage);
    }
    if (typeof callableError.message === 'string' && callableError.message.trim()) {
      return new Error(callableError.message);
    }
  }

  return error instanceof Error ? error : new Error(fallbackMessage);
}

export type LeaseType = 'Temporary' | 'Regular';
export type RoomType = 'Single' | 'Shared' | 'Suite';

export interface Tenant {
  id: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  emergencyContact?: string;
  emergencyContactName?: string;
  emergencyContactRelationship?: string;
  emergencyContactPhone?: string;
  roomNumber: string;
  roomType?: RoomType;
  numberOfOccupants?: number;
  maxOccupancyCapacity?: number;
  leaseType?: LeaseType;
  leaseStatus?: 'pending' | 'active';
  approvedAt?: string;
  approvedApplicationId?: string;
  securityDepositAmount?: number;
  securityDepositMonths?: number;
  desiredMoveInDate?: string;
  actualMoveInDate?: string;
  leaseStartDate: string;
  leaseEndDate: string;
  leaseRenewalDeclined?: boolean;
  rentAmount: number;
  status: 'active' | 'inactive' | 'pending';
  balance: number;
  registeredDate: string;
}

export interface RoomPhotoItem {
  url: string;
  label: string;
}

export const MAX_ROOM_PHOTO_LABEL_LENGTH = 40;
export const UPCOMING_AVAILABILITY_WINDOW_DAYS = 45;

export function getLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isDateWithinUpcomingWindow(
  dateValue: string | undefined,
  referenceDate = getLocalIsoDate(),
  windowDays = UPCOMING_AVAILABILITY_WINDOW_DAYS
): boolean {
  if (!dateValue) {
    return false;
  }
  const targetMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue.trim());
  const refMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceDate.trim());
  if (!targetMatch || !refMatch) {
    return false;
  }
  const targetUtc = Date.UTC(Number(targetMatch[1]), Number(targetMatch[2]) - 1, Number(targetMatch[3]));
  const refUtc = Date.UTC(Number(refMatch[1]), Number(refMatch[2]) - 1, Number(refMatch[3]));
  const diffDays = Math.round((targetUtc - refUtc) / 86_400_000);
  return diffDays >= 0 && diffDays <= windowDays;
}

export function normalizeRoomPhotoLabels(
  imageUrls: readonly string[],
  imageLabels?: readonly string[]
): string[] {
  return imageUrls.map((_, index) =>
    String(imageLabels?.[index] ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_ROOM_PHOTO_LABEL_LENGTH)
  );
}

export function getRoomPhotoItems(room: Pick<Room, 'imageUrl' | 'imageUrls' | 'imageLabels'>): RoomPhotoItem[] {
  const urls = room.imageUrls?.length
    ? room.imageUrls
    : room.imageUrl
      ? [room.imageUrl]
      : [];
  const labels = normalizeRoomPhotoLabels(urls, room.imageLabels);
  return urls.map((url, index) => ({
    url,
    label: labels[index] ?? ''
  }));
}

export interface Room {
  id?: string;
  number: number;
  status: 'occupied' | 'vacant' | 'maintenance';
  roomType?: RoomType;
  maxOccupancyCapacity?: number;
  currentOccupants?: number;
  monthlyRent?: number;
  securityDepositAmount?: number;
  imageUrl?: string;
  imageUrls?: string[];
  imageLabels?: string[];
  description?: string;
  upcomingAvailableDate?: string;
  upcomingAvailableSlots?: number;
  upcomingAvailabilityTenantId?: string;
}

export interface RoomAssignmentValidationResult {
  isValid: boolean;
  message: string;
  remainingCapacity: number;
  currentOccupants: number;
  maxOccupancyCapacity: number;
}

@Injectable({
  providedIn: 'root'
})
export class TenantService {
  private readonly auth = inject(Auth, { optional: true });
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly functions = inject(Functions, { optional: true });
  private readonly injector = inject(Injector);
  private tenantSubscription?: Subscription;
  private roomSubscription?: Subscription;

  private tenantsSubject = new BehaviorSubject<Tenant[]>([]);
  private roomsSubject = new BehaviorSubject<Room[]>([]);

  tenants$ = this.tenantsSubject.asObservable();
  rooms$ = this.roomsSubject.asObservable();

  constructor() {
    this.listenForRooms();
    this.listenForAuthenticatedData();
  }

  getTenants(): Observable<Tenant[]> {
    return this.tenants$;
  }

  getRooms(): Observable<Room[]> {
    return this.rooms$;
  }

  getTenantsSnapshot(): Tenant[] {
    return this.tenantsSubject.value;
  }

  getRoomsSnapshot(): Room[] {
    return this.roomsSubject.value;
  }

  isRoomAvailable(room: Room, requestedOccupants = 1): boolean {
    if (room.status === 'maintenance' || !Number.isInteger(requestedOccupants) || requestedOccupants < 1) {
      return false;
    }
    const maxCapacity = room.roomType === 'Single'
      ? 1
      : room.maxOccupancyCapacity ?? this.getDefaultCapacityForRoom(room.number);
    const occupants = room.currentOccupants ?? (room.status === 'occupied' ? 1 : 0);
    if (room.roomType === 'Shared') {
      return occupants + requestedOccupants <= maxCapacity;
    }
    return room.status === 'vacant' && occupants === 0 && requestedOccupants <= maxCapacity;
  }

  isRoomUpcomingAvailable(room: Room, requestedOccupants = 1, todayDate?: string): boolean {
    if (room.status === 'maintenance' || !Number.isInteger(requestedOccupants) || requestedOccupants < 1) {
      return false;
    }
    if (!isDateWithinUpcomingWindow(room.upcomingAvailableDate, todayDate)) {
      return false;
    }
    const upcomingSlots = Number(room.upcomingAvailableSlots ?? 0);
    if (!Number.isInteger(upcomingSlots) || upcomingSlots < 1) {
      return false;
    }
    const maxCapacity = this.getRoomCapacity(room);
    if (room.roomType === 'Single') {
      return requestedOccupants === 1;
    }
    if (room.roomType === 'Shared') {
      const occupants = room.currentOccupants ?? (room.status === 'occupied' ? 1 : 0);
      const upcomingCapacity = Math.min(maxCapacity, Math.max(maxCapacity - occupants, 0) + upcomingSlots);
      return requestedOccupants <= upcomingCapacity;
    }
    return requestedOccupants <= maxCapacity;
  }

  isRoomBookableOrUpcoming(room: Room, requestedOccupants = 1, todayDate?: string): boolean {
    return this.isRoomAvailable(room, requestedOccupants) ||
      this.isRoomUpcomingAvailable(room, requestedOccupants, todayDate);
  }

  async setLeaseNonRenewalListing(tenant: Tenant, nonRenewing: boolean): Promise<void> {
    if (tenant.status !== 'active') {
      throw new Error('Only active tenants can be marked for lease non-renewal.');
    }
    if (nonRenewing && !isDateWithinUpcomingWindow(tenant.leaseEndDate)) {
      throw new Error(
        `Only leases ending within the next ${UPCOMING_AVAILABILITY_WINDOW_DAYS} days can be posted as upcoming available rooms.`
      );
    }

    const updatedTenants = this.tenantsSubject.value.map((item) =>
      item.id === tenant.id ? { ...item, leaseRenewalDeclined: nonRenewing } : item
    );
    const roomNumber = Number.parseInt(tenant.roomNumber, 10);
    const room = this.roomsSubject.value.find((entry) => entry.number === roomNumber);
    const remainingNonRenewing = updatedTenants
      .filter((item) =>
        item.status === 'active' &&
        Number.parseInt(item.roomNumber, 10) === roomNumber &&
        item.leaseRenewalDeclined === true &&
        isDateWithinUpcomingWindow(item.leaseEndDate)
      )
      .sort((a, b) => a.leaseEndDate.localeCompare(b.leaseEndDate));

    const earliest = remainingNonRenewing[0];
    const nextUpcomingDate = earliest?.leaseEndDate;
    const nextUpcomingSlots = earliest
      ? remainingNonRenewing
          .filter((item) => item.leaseEndDate === earliest.leaseEndDate)
          .reduce((sum, item) => sum + Math.max(1, item.numberOfOccupants ?? 1), 0)
      : undefined;
    const nextUpcomingTenantId = earliest?.id;

    if (this.firestore) {
      await runInInjectionContext(this.injector, () =>
        updateDoc(doc(this.firestore!, 'tenants', tenant.id), {
          leaseRenewalDeclined: nonRenewing
        })
      );
      if (room && room.status !== 'maintenance') {
        await runInInjectionContext(this.injector, () =>
          updateDoc(doc(this.firestore!, 'rooms', String(roomNumber)), nextUpcomingDate
            ? {
                upcomingAvailableDate: nextUpcomingDate,
                upcomingAvailableSlots: nextUpcomingSlots,
                upcomingAvailabilityTenantId: nextUpcomingTenantId
              }
            : {
                upcomingAvailableDate: deleteField(),
                upcomingAvailableSlots: deleteField(),
                upcomingAvailabilityTenantId: deleteField()
              })
        );
      }
    }

    this.tenantsSubject.next(updatedTenants);
    if (room && room.status !== 'maintenance') {
      this.roomsSubject.next(this.roomsSubject.value.map((entry) => {
        if (entry.number !== roomNumber) {
          return entry;
        }
        if (nextUpcomingDate) {
          return {
            ...entry,
            upcomingAvailableDate: nextUpcomingDate,
            upcomingAvailableSlots: nextUpcomingSlots,
            upcomingAvailabilityTenantId: nextUpcomingTenantId
          };
        }
        const {
          upcomingAvailableDate: _date,
          upcomingAvailableSlots: _slots,
          upcomingAvailabilityTenantId: _tenantId,
          ...rest
        } = entry;
        return rest;
      }));
    }
  }

  getRoomCapacity(room: Room): number {
    if (room.roomType === 'Single') {
      return 1;
    }
    if (room.roomType === 'Shared' || room.roomType === 'Suite') {
      return room.maxOccupancyCapacity ?? 4;
    }
    return room.maxOccupancyCapacity ?? this.getDefaultCapacityForRoom(room.number);
  }

  calculateRoomChargeShare(
    room: Room,
    totalAmount: number,
    _addedOccupants = 0,
    chargeOccupants = 1
  ): number {
    if (room.roomType !== 'Shared') {
      return totalAmount;
    }
    const occupants = Math.max(chargeOccupants, 1);
    return Math.round((totalAmount * occupants) * 100) / 100;
  }

  getTenantById(id: string): Tenant | undefined {
    return this.tenantsSubject.value.find((tenant) => tenant.id === id);
  }

  getCurrentRoomOccupants(roomNumber: number): number {
    return this.getRoomCapacitySummary(roomNumber).currentOccupants;
  }

  applyTenantPayment(tenantId: string, amount: number): Tenant | undefined {
    const tenant = this.getTenantById(tenantId);
    if (!tenant || !Number.isFinite(amount) || amount <= 0 || tenant.balance >= 0) {
      return undefined;
    }

    this.updateTenant(tenantId, {
      balance: Math.min(tenant.balance + amount, 0)
    });
    return this.getTenantById(tenantId);
  }

  addTenantCharge(tenantId: string, amount: number): Tenant | undefined {
    const tenant = this.getTenantById(tenantId);
    if (!tenant || !Number.isFinite(amount) || amount <= 0) {
      return undefined;
    }

    this.updateTenant(tenantId, { balance: tenant.balance - amount });
    return this.getTenantById(tenantId);
  }

  addTenant(tenant: Omit<Tenant, 'id' | 'registeredDate'>): void {
    const currentTenants = this.tenantsSubject.value;
    const newTenant: Tenant = {
      ...tenant,
      id: String(this.getNextTenantId(currentTenants)),
      registeredDate: new Date().toISOString().split('T')[0]
    };
    this.tenantsSubject.next([...currentTenants, newTenant]);
    void this.persistTenant(newTenant);
    this.updateRoomStatus(Number.parseInt(tenant.roomNumber, 10), 'occupied');
  }

  ensureTenantProfile(tenant: Omit<Tenant, 'id' | 'registeredDate'>): Tenant {
    const existingTenant = this.tenantsSubject.value.find(
      item => item.email.trim().toLowerCase() === tenant.email.trim().toLowerCase()
    );
    if (existingTenant) {
      return existingTenant;
    }

    const newTenant: Tenant = {
      ...tenant,
      id: String(this.getNextTenantId(this.tenantsSubject.value)),
      registeredDate: new Date().toISOString().split('T')[0]
    };
    this.tenantsSubject.next([...this.tenantsSubject.value, newTenant]);
    void this.persistTenant(newTenant);
    if (newTenant.roomNumber) {
      this.updateRoomStatus(Number.parseInt(newTenant.roomNumber, 10), 'occupied');
    }
    return newTenant;
  }

  updateTenant(id: string, updates: Partial<Tenant>): void {
    const currentTenants = this.tenantsSubject.value;
    const oldTenant = currentTenants.find((tenant) => tenant.id === id);

    const updatedTenants = currentTenants.map((tenant) =>
      tenant.id === id ? { ...tenant, ...updates } : tenant
    );
    this.tenantsSubject.next(updatedTenants);
    const updatedTenant = updatedTenants.find((tenant) => tenant.id === id);

    if (updatedTenant) {
      void this.persistTenant(updatedTenant);
    }
    if (oldTenant && updatedTenant &&
        (oldTenant.roomNumber !== updatedTenant.roomNumber ||
          oldTenant.status !== updatedTenant.status ||
          oldTenant.numberOfOccupants !== updatedTenant.numberOfOccupants)) {
      if (oldTenant.roomNumber !== updatedTenant.roomNumber) {
        this.updateRoomStatus(Number.parseInt(oldTenant.roomNumber, 10), 'vacant');
      }
      this.updateRoomStatus(Number.parseInt(updatedTenant.roomNumber, 10), 'occupied');
    }
  }

  applyServerTenantUpdate(id: string, updates: Partial<Tenant>): void {
    const currentTenants = this.tenantsSubject.value;
    if (!currentTenants.some((tenant) => tenant.id === id)) {
      return;
    }
    this.tenantsSubject.next(currentTenants.map((tenant) =>
      tenant.id === id ? { ...tenant, ...updates } : tenant
    ));
  }

  async saveLeaseDetails(
    tenantId: string,
    details: {
      leaseStartDate: string;
      leaseEndDate: string;
      rentAmount: number;
      advanceRentMonths: number;
      securityDepositMonths: number;
    }
  ): Promise<void> {
    const tenant = this.tenantsSubject.value.find((item) => item.id === tenantId);
    if (!tenant) {
      throw new Error('The tenant record could not be found.');
    }
    if (!this.isValidDate(details.leaseStartDate) ||
        !this.isValidDate(details.leaseEndDate) ||
        details.leaseEndDate < details.leaseStartDate) {
      throw new Error('Enter a valid start date and an end date on or after the start date.');
    }
    if (!Number.isFinite(details.rentAmount) || details.rentAmount < 0 ||
        !Number.isInteger(details.advanceRentMonths) || details.advanceRentMonths < 1 ||
        !Number.isInteger(details.securityDepositMonths) || details.securityDepositMonths < 0) {
      throw new Error('Enter a non-negative monthly rent, at least one whole month of advance rent, and a non-negative whole number of deposit months.');
    }
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured; lease details were not saved.');
    }

    try {
      const confirmLease = httpsCallable<
        typeof details & { tenantId: string },
        {
          securityDepositAmount: number;
          securityDepositMonths: number;
          rentAmount: number;
          balance: number;
        }
      >(this.functions, 'confirmPendingLease');
      const result = await confirmLease({ tenantId, ...details });
      const updates: Partial<Tenant> = {
        leaseStartDate: details.leaseStartDate,
        leaseEndDate: details.leaseEndDate,
        actualMoveInDate: tenant.actualMoveInDate || details.leaseStartDate,
        rentAmount: result.data.rentAmount,
        leaseStatus: 'active',
        leaseRenewalDeclined: false,
        securityDepositAmount: result.data.securityDepositAmount,
        balance: result.data.balance
      };
      if (tenant.leaseStatus === 'pending' || !tenant.leaseStartDate || !tenant.leaseEndDate) {
        updates.securityDepositMonths = result.data.securityDepositMonths;
      }
      this.tenantsSubject.next(this.tenantsSubject.value.map((item) =>
        item.id === tenantId ? { ...item, ...updates } : item
      ));
    } catch (error) {
      console.error(`Lease details for tenant ${tenantId} could not be saved:`, error);
      throw error;
    }
  }

  async deleteTenant(id: string): Promise<{ message: string; authAccountDeleted: boolean | null }> {
    const currentTenants = this.tenantsSubject.value;
    const tenant = currentTenants.find((item) => item.id === id);
    if (!tenant) {
      throw new Error('The tenant record could not be found.');
    }
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured; the tenant was not deleted.');
    }

    const deleteTenant = httpsCallable<
      { tenantId: string },
      { message: string; authAccountDeleted: boolean | null }
    >(
      this.functions,
      'deleteTenantRecord'
    );
    const result = await deleteTenant({ tenantId: id }).catch((error: unknown) => {
      throw getDeletionError(error, 'tenant');
    });
    const remainingTenants = currentTenants.filter((item) => item.id !== id);
    this.tenantsSubject.next(remainingTenants);
    const roomNumber = Number.parseInt(tenant.roomNumber, 10);
    this.updateRoomStatus(roomNumber, 'vacant');
    return result.data;
  }

  async addRoom(roomDetails: Omit<Room, 'id' | 'status' | 'currentOccupants'>): Promise<boolean> {
    const currentRooms = this.roomsSubject.value;
    if (currentRooms.some((room) => room.number === roomDetails.number)) {
      return false;
    }

    const { imageUrl, imageUrls, imageLabels, description, ...roomFields } = roomDetails;
    const normalizedImageUrls = imageUrls?.length ? imageUrls : imageUrl ? [imageUrl] : [];
    const normalizedImageLabels = normalizeRoomPhotoLabels(normalizedImageUrls, imageLabels);
    const trimmedImageUrl = imageUrl?.trim();
    const trimmedDescription = description?.trim();
    const newRoom: Room = {
      ...roomFields,
      maxOccupancyCapacity: roomFields.roomType === 'Single' ? 1 : roomFields.maxOccupancyCapacity,
      status: 'vacant',
      currentOccupants: 0,
      ...(normalizedImageUrls.length
        ? {
            imageUrl: normalizedImageUrls[0],
            imageUrls: normalizedImageUrls,
            ...(normalizedImageLabels.some(Boolean) ? { imageLabels: normalizedImageLabels } : {})
          }
        : trimmedImageUrl ? { imageUrl: trimmedImageUrl } : {}),
      ...(trimmedDescription ? { description: trimmedDescription } : {})
    };
    const saved = await this.saveRoomToFirestore(newRoom);
    if (!saved) {
      return false;
    }
    this.roomsSubject.next([...currentRooms, newRoom].sort((a, b) => a.number - b.number));
    return true;
  }

  async updateRoomDetails(
    roomNumber: number,
    details: {
      roomType: RoomType;
      maxOccupancyCapacity: number;
      monthlyRent: number;
      securityDepositAmount: number;
      description: string;
      imageUrls: string[];
      imageLabels?: string[];
    }
  ): Promise<void> {
    if (!this.firestore) {
      throw new Error('Firestore is not configured; room details were not saved.');
    }
    const maxOccupancyCapacity = details.roomType === 'Single' ? 1 : details.maxOccupancyCapacity;
    if (!Number.isInteger(maxOccupancyCapacity) || maxOccupancyCapacity < 1 ||
        !Number.isFinite(details.monthlyRent) || details.monthlyRent < 0 ||
        !Number.isFinite(details.securityDepositAmount) || details.securityDepositAmount < 0) {
      throw new Error('Enter a valid room capacity, monthly rent, and security deposit.');
    }

    const currentRooms = this.roomsSubject.value;
    const room = currentRooms.find((item) => item.number === roomNumber);
    if (!room) {
      throw new Error(`Room ${roomNumber} could not be found.`);
    }
    const activeRoomTenants = this.tenantsSubject.value.filter((tenant) =>
      Number.parseInt(tenant.roomNumber, 10) === roomNumber && tenant.status !== 'inactive'
    );
    const activeOccupants = this.getRoomCapacitySummary(roomNumber).currentOccupants;
    if (details.roomType !== 'Shared' && activeRoomTenants.length > 1) {
      throw new Error('Single rooms and Suites can have only one tenant account. Move or consolidate tenants before changing this room type.');
    }
    if (details.roomType === 'Single' && activeOccupants > 1) {
      throw new Error('A Single room can only have one occupant.');
    }
    if (maxOccupancyCapacity < activeOccupants) {
      throw new Error(`Capacity cannot be lower than the ${activeOccupants} current occupant(s).`);
    }

    const normalizedImageLabels = normalizeRoomPhotoLabels(
      details.imageUrls,
      details.imageLabels
    );
    const updates = {
      roomType: details.roomType,
      maxOccupancyCapacity,
      monthlyRent: details.monthlyRent,
      securityDepositAmount: details.securityDepositAmount,
      description: details.description.trim(),
      imageUrls: details.imageUrls,
      imageUrl: details.imageUrls[0] ?? '',
      imageLabels: normalizedImageLabels
    };
    await updateDoc(doc(this.firestore, 'rooms', String(roomNumber)), updates);
    this.roomsSubject.next(currentRooms.map((item) =>
      item.number === roomNumber ? { ...item, ...updates } : item
    ));
  }

  async removeRoom(roomNumber: number): Promise<{ message: string; photoCleanupComplete: boolean }> {
    const currentRooms = this.roomsSubject.value;
    const room = currentRooms.find((item) => item.number === roomNumber);
    if (!room) {
      throw new Error(`Room ${roomNumber} could not be found.`);
    }
    if (room.status === 'occupied' || this.tenantsSubject.value.some((tenant) =>
      Number.parseInt(tenant.roomNumber, 10) === roomNumber && tenant.status !== 'inactive'
    )) {
      throw new Error('A room assigned to a tenant cannot be deleted.');
    }
    if (!this.functions) {
      throw new Error('Firebase Functions is not configured; the room was not deleted.');
    }

    const deleteRoom = httpsCallable<
      { roomNumber: number },
      { message: string; photoCleanupComplete: boolean }
    >(this.functions, 'deleteRoomRecord');
    const result = await deleteRoom({ roomNumber }).catch((error: unknown) => {
      throw getDeletionError(error, 'room');
    });
    this.roomsSubject.next(currentRooms.filter((item) => item.number !== roomNumber));
    return result.data;
  }

  setRoomMaintenance(roomNumber: number, inMaintenance: boolean): void {
    this.updateRoomStatus(
      roomNumber,
      inMaintenance ? 'maintenance' : 'vacant',
      !inMaintenance
    );
  }

  private updateRoomStatus(
    roomNumber: number,
    status: Room['status'],
    allowMaintenanceClear = false
  ): void {
    const currentRooms = this.roomsSubject.value;
    const currentOccupants = this.getRoomCapacitySummary(roomNumber).currentOccupants;
    const room = currentRooms.find((entry) => entry.number === roomNumber);
    const updatedStatus: Room['status'] = status === 'maintenance'
      ? 'maintenance'
      : room?.status === 'maintenance' && !allowMaintenanceClear
        ? 'maintenance'
        : currentOccupants > 0 ? 'occupied' : 'vacant';
    const updatedRooms = currentRooms.map((room) =>
      room.number === roomNumber
        ? {
            ...room,
            currentOccupants,
            status: updatedStatus
          }
        : room
    );
    this.roomsSubject.next(updatedRooms);
    const updatedRoom = updatedRooms.find((room) => room.number === roomNumber);
    if (updatedRoom) {
      void this.updateRoomStatusInFirestore(
        roomNumber,
        updatedRoom.status,
        currentOccupants
      ).catch((error) => {
        console.error(`Room ${roomNumber} status could not be saved to Firestore:`, error);
      });
    }
  }

  private recalculateSharedRoomRent(roomNumber: number): void {
    const room = this.roomsSubject.value.find((entry) => entry.number === roomNumber);
    if (!room || room.roomType !== 'Shared') {
      return;
    }

    const roomTenants = this.tenantsSubject.value.filter(
      (tenant) => Number(tenant.roomNumber) === roomNumber && tenant.status !== 'inactive'
    );
    const totalOccupants = roomTenants.reduce(
      (total, tenant) => total + (tenant.numberOfOccupants ?? 1),
      0
    );
    if (totalOccupants <= 0) {
      return;
    }

    const updatedTenants = this.tenantsSubject.value.map((tenant) => {
      if (!roomTenants.some((roomTenant) => roomTenant.id === tenant.id)) {
        return tenant;
      }

      const rentAmount = this.calculateRoomChargeShare(
        room,
        room.monthlyRent ?? this.getCalculatedRent({
        roomType: room.roomType,
        roomNumber
        }),
        0,
        tenant.numberOfOccupants ?? 1
      );
      return tenant.rentAmount === rentAmount ? tenant : { ...tenant, rentAmount };
    });
    const changedTenants = updatedTenants.filter((tenant, index) =>
      tenant !== this.tenantsSubject.value[index]
    );
    if (changedTenants.length === 0) {
      return;
    }

    this.tenantsSubject.next(updatedTenants);
    for (const tenant of changedTenants) {
      void this.persistTenant(tenant).catch((error: unknown) => {
        console.error(`Shared-room rent for tenant ${tenant.id} could not be saved:`, error);
      });
    }
  }

  searchTenants(query: string): Observable<Tenant[]> {
    return new Observable((observer) => {
      const filtered = this.tenantsSubject.value.filter(
        (tenant) =>
          tenant.name.toLowerCase().includes(query.toLowerCase()) ||
          tenant.email.toLowerCase().includes(query.toLowerCase()) ||
          tenant.roomNumber.includes(query) ||
          tenant.phone.includes(query)
      );
      observer.next(filtered);
      observer.complete();
    });
  }

  getVacantRooms(): string[] {
    return this.roomsSubject.value
      .filter((room) => this.isRoomAvailable(room))
      .map((room) => String(room.number));
  }

  getCalculatedRent(input: { roomType?: RoomType; roomNumber?: number }): number {
    const roomType = this.normalizeRoomType(input.roomType) ?? this.getDefaultRoomType(input.roomNumber ?? 101);
    const defaultRent: Record<RoomType, number> = {
      Single: 1200,
      Shared: 2100,
      Suite: 3200
    };
    return defaultRent[roomType];
  }

  getRoomCapacitySummary(
    roomNumber: number,
    excludingTenantId?: string
  ): { currentOccupants: number; maxOccupancyCapacity: number; remainingCapacity: number } {
    const room = this.roomsSubject.value.find((entry) => entry.number === roomNumber);
    const roomTenants = this.tenantsSubject.value.filter(
      (tenant) =>
        tenant.id !== excludingTenantId &&
        Number.parseInt(tenant.roomNumber, 10) === roomNumber &&
        tenant.status !== 'inactive'
    );
    const currentOccupants = roomTenants.length > 0
      ? roomTenants.reduce((total, tenant) => total + (tenant.numberOfOccupants ?? 1), 0)
      : excludingTenantId
        ? 0
        : room?.currentOccupants ?? 0;
    const maxOccupancyCapacity = room ? this.getRoomCapacity(room) : this.getDefaultCapacityForRoom(roomNumber);

    return {
      currentOccupants,
      maxOccupancyCapacity,
      remainingCapacity: Math.max(maxOccupancyCapacity - currentOccupants, 0)
    };
  }

  validateRoomAssignment(input: {
    roomNumber: number;
    numberOfOccupants?: number;
    maxOccupancyCapacity?: number;
    excludingTenantId?: string;
  }): RoomAssignmentValidationResult {
    const resolvedRoom = this.roomsSubject.value.find((room) => room.number === input.roomNumber);
    const maxOccupancyCapacity = resolvedRoom
      ? this.getRoomCapacity(resolvedRoom)
      : input.maxOccupancyCapacity ?? this.getDefaultCapacityForRoom(input.roomNumber);
    const currentOccupants = this.getRoomCapacitySummary(
      input.roomNumber,
      input.excludingTenantId
    ).currentOccupants;
    const requestedOccupants = Math.max(input.numberOfOccupants ?? 1, 1);
    const projectedOccupancy = currentOccupants + requestedOccupants;

    if (resolvedRoom?.status === 'maintenance') {
      return {
        isValid: false,
        message: `Room ${input.roomNumber} is under maintenance and cannot be assigned.`,
        remainingCapacity: Math.max(maxOccupancyCapacity - currentOccupants, 0),
        currentOccupants,
        maxOccupancyCapacity
      };
    }

    if (requestedOccupants > maxOccupancyCapacity) {
      return {
        isValid: false,
        message: `This room allows a maximum of ${maxOccupancyCapacity} occupants. The requested capacity exceeds the configured limit.`,
        remainingCapacity: Math.max(maxOccupancyCapacity - currentOccupants, 0),
        currentOccupants,
        maxOccupancyCapacity
      };
    }

    if (projectedOccupancy > maxOccupancyCapacity) {
      return {
        isValid: false,
        message: `Room ${input.roomNumber} cannot accommodate ${projectedOccupancy} occupants because its capacity is ${maxOccupancyCapacity}.`,
        remainingCapacity: Math.max(maxOccupancyCapacity - currentOccupants, 0),
        currentOccupants,
        maxOccupancyCapacity
      };
    }

    if (resolvedRoom && resolvedRoom.roomType !== 'Shared' &&
        currentOccupants > 0) {
      return {
        isValid: false,
        message: `Room ${input.roomNumber} is assigned as one room-level rental and cannot have another tenant account.`,
        remainingCapacity: Math.max(maxOccupancyCapacity - currentOccupants, 0),
        currentOccupants,
        maxOccupancyCapacity
      };
    }

    return {
      isValid: true,
      message: `Room ${input.roomNumber} has ${Math.max(maxOccupancyCapacity - currentOccupants, 0)} remaining slots.`,
      remainingCapacity: Math.max(maxOccupancyCapacity - currentOccupants, 0),
      currentOccupants,
      maxOccupancyCapacity
    };
  }

  calculateRentStatus(input: {
    billedAmount: number;
    paidAmount: number;
    dueDate: string;
  }): 'Paid' | 'Partially Paid' | 'Overdue' | 'Unpaid' {
    const outstandingBalance = Math.max(input.billedAmount - input.paidAmount, 0);

    if (input.paidAmount >= input.billedAmount) {
      return 'Paid';
    }

    if (this.isPastDue(input.dueDate) && outstandingBalance > 0) {
      return 'Overdue';
    }

    if (input.paidAmount > 0 && outstandingBalance > 0) {
      return 'Partially Paid';
    }

    return 'Unpaid';
  }

  private isPastDue(dueDate: string): boolean {
    if (!dueDate) {
      return false;
    }

    const currentDate = new Date();
    const dateOnlyParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);
    let due: Date;
    if (dateOnlyParts) {
      const year = Number(dateOnlyParts[1]);
      const month = Number(dateOnlyParts[2]);
      const day = Number(dateOnlyParts[3]);
      due = new Date(year, month - 1, day);
      if (due.getFullYear() !== year || due.getMonth() !== month - 1 || due.getDate() !== day) {
        return false;
      }
    } else {
      due = new Date(dueDate);
    }
    if (Number.isNaN(due.getTime())) {
      return false;
    }
    const todayAtMidnight = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
    const dueAtMidnight = new Date(due.getFullYear(), due.getMonth(), due.getDate());
    return dueAtMidnight.getTime() < todayAtMidnight.getTime();
  }

  private getDefaultRoomType(roomNumber?: number): RoomType {
    if ((roomNumber ?? 0) >= 201) {
      return 'Shared';
    }
    return 'Single';
  }

  private getDefaultCapacityForRoom(roomNumber: number): number {
    return this.getDefaultRoomType(roomNumber) === 'Shared' ? 4 : 1;
  }

  private normalizeRoomType(value: unknown): RoomType | undefined {
    if (value === 'Double') {
      return 'Shared';
    }
    return value === 'Single' || value === 'Shared' || value === 'Suite' ? value : undefined;
  }

  private getNextTenantId(tenants: Tenant[]): number {
    return tenants.reduce((maximum, tenant) => {
      const id = Number.parseInt(tenant.id, 10);
      return Number.isFinite(id) ? Math.max(maximum, id) : maximum;
    }, 0) + 1;
  }

  private listenForAuthenticatedData(): void {
    const auth = this.auth;
    const firestore = this.firestore;
    if (!auth || !firestore) {
      return;
    }

    onAuthStateChanged(auth, async (user) => {
      this.tenantSubscription?.unsubscribe();
      this.tenantsSubject.next([]);
      if (!user) {
        return;
      }

      try {
        const profile = await runInInjectionContext(this.injector, () =>
          getDoc(doc(firestore, 'users', user.uid))
        );
        const isAdmin = profile.data()?.['role'] === 'admin';
        const tenants$ = runInInjectionContext(this.injector, () => {
          const tenantCollection = collection(firestore, 'tenants');
          const tenantQuery = isAdmin
            ? tenantCollection
            : query(tenantCollection, where('email', '==', user.email?.trim().toLowerCase() ?? ''));
          return collectionData(tenantQuery, { idField: 'id' });
        });
        this.tenantSubscription = tenants$.subscribe({
          next: (snapshot) => this.tenantsSubject.next(
            (snapshot as Array<Tenant & { roomType?: unknown }>).map((tenant) => ({
              ...tenant,
              ...(tenant.roomType
                ? { roomType: this.normalizeRoomType(tenant.roomType) }
                : {})
            }))
          ),
          error: (error) => console.error('Tenant records could not be loaded:', error)
        });

      } catch (error) {
        console.error('Firebase data access could not be initialized:', error);
      }
    });
  }

  private listenForRooms(): void {
    const firestore = this.firestore;
    if (!firestore) {
      return;
    }
    const rooms$ = runInInjectionContext(this.injector, () =>
      collectionData(collection(firestore, 'rooms'), { idField: 'id' })
    );
    this.roomSubscription = rooms$.subscribe({
      next: (snapshot) => this.roomsSubject.next(
        (snapshot as Array<Room & { id: string; roomType?: unknown }>).map(({ id, ...room }) => {
          const roomType = this.normalizeRoomType(room.roomType) ??
            this.getDefaultRoomType(room.number);
          return {
            ...room,
            roomType,
            maxOccupancyCapacity: room.maxOccupancyCapacity ??
              (roomType === 'Shared' || roomType === 'Suite' ? 4 : 1),
            currentOccupants: room.currentOccupants ??
              (room.status === 'occupied' ? 1 : 0)
          };
        })
      ),
      error: (error) => console.error('Room records could not be loaded:', error)
    });
  }

  private async persistTenant(tenant: Tenant): Promise<void> {
    if (!this.firestore) {
      return;
    }

    try {
      await setDoc(doc(this.firestore, 'tenants', tenant.id), { ...tenant });
    } catch (error) {
      console.error(`Tenant ${tenant.id} could not be saved to Firestore:`, error);
      throw error;
    }
  }

  private isValidDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  async saveRoomToFirestore(room: Room): Promise<boolean> {
    if (!this.firestore) {
      throw new Error('Firestore is not configured; the room was not saved.');
    }

    const roomDocument = { ...room, id: String(room.number) };
    try {
      const roomRef = doc(this.firestore, 'rooms', String(room.number));
      return await runTransaction(this.firestore, async (transaction) => {
        const existingRoom = await transaction.get(roomRef);
        if (existingRoom.exists()) {
          return false;
        }
        transaction.set(roomRef, roomDocument);
        return true;
      });
    } catch (error) {
      console.error(`Room ${room.number} could not be saved to Firestore:`, error);
      throw error;
    }
  }

  private async updateRoomStatusInFirestore(
    roomNumber: number,
    status: Room['status'],
    currentOccupants: number
  ): Promise<void> {
    if (!this.firestore) {
      throw new Error('Firestore is not configured; the room status was not saved.');
    }

    await updateDoc(doc(this.firestore, 'rooms', String(roomNumber)), {
      status,
      currentOccupants
    });
  }

}
