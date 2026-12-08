import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AuthService, EMERGENCY_CONTACT_RELATIONSHIPS, ROOM_VISIT_TIME_SLOTS } from '../auth.service';
import { getLocalIsoDate, getRoomPhotoItems, Room, RoomPhotoItem, TenantService } from '../tenant-management/tenant.service';
import { TermsConsentService } from '../terms-and-conditions/terms-consent.service';

@Component({
  selector: 'app-tenant-application',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './tenant-application.component.html',
  styleUrls: ['./tenant-application.component.css']
})
export class TenantApplicationComponent {
  private readonly authService = inject(AuthService);
  private readonly tenantService = inject(TenantService);
  private readonly termsConsent = inject(TermsConsentService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly formBuilder = inject(FormBuilder);

  submitted = false;
  submitting = false;
  submitMessage = '';
  submitSucceeded = false;
  lastSubmittedEmail = '';
  requestMode: 'application' | 'visitation' = 'application';
  readonly visitTimeSlots = ROOM_VISIT_TIME_SLOTS;
  readonly relationshipOptions = EMERGENCY_CONTACT_RELATIONSHIPS;
  readonly todayIso = getLocalIsoDate();
  showRoomPicker = false;
  private rooms: Room[] = [];
  selectedRoomDetails: Room | null = null;
  previewedRoom: Room | null = null;
  previewPhotoIndex = 0;

  applicationForm = this.formBuilder.nonNullable.group({
    fullname: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^\d{11}$/)]],
    preferredRoom: ['', Validators.required],
    numberOfOccupants: [1, [Validators.min(1)]],
    desiredMoveInDate: ['', Validators.required],
    notes: [''],
    smsConsent: [false]
  });

  visitationScheduleForm = this.formBuilder.nonNullable.group({
    preferredVisitDate: ['', Validators.required],
    preferredVisitTime: [ROOM_VISIT_TIME_SLOTS[0] as string, Validators.required]
  });

  emergencyContactForm = this.formBuilder.nonNullable.group({
    emergencyContactName: ['', [Validators.required, Validators.minLength(2)]],
    emergencyContactRelationship: ['', Validators.required],
    emergencyContactPhone: ['', [Validators.required, Validators.pattern(/^\d{11}$/)]],
    homeAddress: ['']
  });

  constructor() {
    if (this.route.snapshot.queryParamMap.get('mode') === 'visit') {
      this.requestMode = 'visitation';
    }
    let requestedRoomNumber = this.route.snapshot.queryParamMap.get('room');
    this.tenantService.rooms$.subscribe((rooms) => {
      this.rooms = rooms;

      const requestedRoom = requestedRoomNumber
        ? this.availableRooms.find((room) => String(room.number) === requestedRoomNumber)
        : undefined;
      if (requestedRoom) {
        this.applicationForm.controls.preferredRoom.setValue(`Room ${requestedRoom.number}`);
        this.selectedRoomDetails = requestedRoom;
        if (this.isUpcomingOnly(requestedRoom) &&
            requestedRoom.upcomingAvailableDate &&
            !this.applicationForm.controls.desiredMoveInDate.value) {
          this.applicationForm.controls.desiredMoveInDate.setValue(requestedRoom.upcomingAvailableDate);
        }
        requestedRoomNumber = null;
      }

      const currentSelection = this.applicationForm.get('preferredRoom')?.value;
      if (currentSelection) {
        const selectedRoom = rooms.find(
          (room) => `Room ${room.number}` === currentSelection || String(room.number) === currentSelection
        );
        this.selectedRoomDetails = selectedRoom ?? null;
      } else {
        this.selectedRoomDetails = null;
      }

      if (this.previewedRoom) {
        const refreshedPreview = rooms.find((room) => room.number === this.previewedRoom?.number);
        this.previewedRoom = refreshedPreview ?? null;
        if (this.previewedRoom) {
          const maxIndex = Math.max(0, this.previewPhotos.length - 1);
          if (this.previewPhotoIndex > maxIndex) {
            this.previewPhotoIndex = maxIndex;
          }
        }
      }
    });
  }

  get availableRooms(): Room[] {
    const requestedOccupants = this.requestMode === 'visitation'
      ? 1
      : Number(this.applicationForm.controls.numberOfOccupants.value ?? 1);
    return this.rooms
      .filter((room) => this.tenantService.isRoomBookableOrUpcoming(room, requestedOccupants))
      .sort((first, second) => first.number - second.number);
  }

  setRequestMode(mode: 'application' | 'visitation'): void {
    if (mode === this.requestMode) {
      return;
    }
    if (mode === 'application' && !this.termsConsent.hasAcceptedCurrentTerms()) {
      const roomParam = this.selectedRoomDetails?.number;
      void this.router.navigate(['/terms-and-conditions'], {
        ...(roomParam ? { queryParams: { room: roomParam } } : {})
      });
      return;
    }
    this.requestMode = mode;
    this.submitted = false;
    this.submitMessage = '';
    this.submitSucceeded = false;
  }

  get selectedRoomRentShare(): number {
    return this.selectedRoomDetails ? this.roomRentShare(this.selectedRoomDetails) : 0;
  }

  get selectedRoomDepositShare(): number {
    return this.selectedRoomDetails ? this.roomDepositShare(this.selectedRoomDetails) : 0;
  }

  get selectedRoomRentDescription(): string {
    return this.selectedRoomDetails
      ? this.roomRentDescription(this.selectedRoomDetails)
      : 'Estimated monthly room rent';
  }

  get selectedRoomDepositDescription(): string {
    return this.selectedRoomDetails
      ? this.roomDepositDescription(this.selectedRoomDetails)
      : 'Estimated room security deposit';
  }

  get minMoveInDate(): string | null {
    return this.selectedRoomDetails && this.isUpcomingOnly(this.selectedRoomDetails)
      ? (this.selectedRoomDetails.upcomingAvailableDate ?? null)
      : null;
  }

  get previewPhotos(): RoomPhotoItem[] {
    return this.previewedRoom ? this.roomPhotos(this.previewedRoom) : [];
  }

  get activePreviewPhoto(): RoomPhotoItem | null {
    return this.previewPhotos[this.previewPhotoIndex] ?? null;
  }

  roomPhotos(room: Room): RoomPhotoItem[] {
    return getRoomPhotoItems(room);
  }

  roomRentShare(room: Room): number {
    const totalRent = room.monthlyRent ?? this.tenantService.getCalculatedRent({
      roomType: room.roomType,
      roomNumber: room.number
    });
    const occupants = Number(this.applicationForm.controls.numberOfOccupants.value ?? 1);
    return this.tenantService.calculateRoomChargeShare(room, totalRent, occupants, occupants);
  }

  roomDepositShare(room: Room): number {
    const occupants = Number(this.applicationForm.controls.numberOfOccupants.value ?? 1);
    return this.tenantService.calculateRoomChargeShare(
      room,
      room.securityDepositAmount ?? 0,
      occupants,
      occupants
    );
  }

  roomRentDescription(room: Room): string {
    return room.roomType === 'Shared'
      ? 'Estimated monthly rent (fixed per person)'
      : 'Estimated monthly room rent';
  }

  roomDepositDescription(room: Room): string {
    return room.roomType === 'Shared'
      ? 'Estimated security deposit (fixed per person)'
      : 'Estimated room security deposit';
  }

  roomCapacity(room: Room): number {
    return this.tenantService.getRoomCapacity(room);
  }

  remainingSlots(room: Room): number {
    return Math.max(0, this.roomCapacity(room) - (room.currentOccupants ?? 0));
  }

  isUpcomingOnly(room: Room): boolean {
    const requestedOccupants = Number(this.applicationForm.controls.numberOfOccupants.value ?? 1);
    return !this.tenantService.isRoomAvailable(room, requestedOccupants) &&
      this.tenantService.isRoomUpcomingAvailable(room, requestedOccupants);
  }

  hasUpcomingOpening(room: Room): boolean {
    return this.tenantService.isRoomUpcomingAvailable(room);
  }

  upcomingSlots(room: Room): number {
    return Math.max(1, Number(room.upcomingAvailableSlots ?? 1));
  }

  isSelectedRoom(room: Room): boolean {
    return this.selectedRoomDetails?.number === room.number;
  }

  openRoomDetails(room: Room, event?: Event, photoIndex = 0): void {
    event?.stopPropagation();
    this.previewedRoom = room;
    const count = this.roomPhotos(room).length;
    this.previewPhotoIndex = count > 0 ? Math.min(Math.max(photoIndex, 0), count - 1) : 0;
  }

  closeRoomDetails(): void {
    this.previewedRoom = null;
    this.previewPhotoIndex = 0;
  }

  selectPreviewPhoto(index: number): void {
    if (index >= 0 && index < this.previewPhotos.length) {
      this.previewPhotoIndex = index;
    }
  }

  showPreviousPreviewPhoto(): void {
    const count = this.previewPhotos.length;
    if (count > 1) {
      this.previewPhotoIndex = (this.previewPhotoIndex - 1 + count) % count;
    }
  }

  showNextPreviewPhoto(): void {
    const count = this.previewPhotos.length;
    if (count > 1) {
      this.previewPhotoIndex = (this.previewPhotoIndex + 1) % count;
    }
  }

  selectRoomFromDetails(room: Room): void {
    this.selectRoom(room);
    this.closeRoomDetails();
  }

  async onSubmit(): Promise<void> {
    if (this.submitting) {
      return;
    }
    this.submitted = true;
    this.submitMessage = '';
    this.submitSucceeded = false;

    if (this.requestMode === 'visitation') {
      await this.submitVisitation();
      return;
    }

    if (this.applicationForm.invalid || this.emergencyContactForm.invalid) {
      this.submitMessage = 'Please complete all required fields, including emergency contact name, relationship, and 11-digit contact number.';
      return;
    }

    const selectedRoomNumber = this.applicationForm.controls.preferredRoom.value.match(/\d+/)?.[0];
    const selectedRoom = this.rooms.find((room) => String(room.number) === selectedRoomNumber);
    const requestedOccupants = Number(this.applicationForm.controls.numberOfOccupants.value ?? 1);
    const immediateAvailable = selectedRoom
      ? this.tenantService.isRoomAvailable(selectedRoom, requestedOccupants)
      : false;
    const upcomingAvailable = selectedRoom
      ? this.tenantService.isRoomUpcomingAvailable(selectedRoom, requestedOccupants)
      : false;
    if (!selectedRoom || (!immediateAvailable && !upcomingAvailable)) {
      this.submitMessage = 'The selected room no longer has enough available capacity. Choose another room.';
      return;
    }
    if (!immediateAvailable && upcomingAvailable && selectedRoom.upcomingAvailableDate &&
        this.applicationForm.controls.desiredMoveInDate.value < selectedRoom.upcomingAvailableDate) {
      this.submitMessage = `Room ${selectedRoom.number} will only be available starting ${selectedRoom.upcomingAvailableDate}. Choose a move-in date on or after ${selectedRoom.upcomingAvailableDate}.`;
      return;
    }

    this.submitting = true;
    try {
      const result = await this.authService.submitTenantApplication({
        ...this.applicationForm.getRawValue(),
        ...this.emergencyContactForm.getRawValue()
      });
      if (!result.success) {
        this.submitMessage = result.message;
        return;
      }

      this.submitSucceeded = true;
      this.submitMessage = result.message ?? 'Application submitted.';
      this.termsConsent.clearAcceptance();
      void this.router.navigate(['/login'], {
        state: {
          applicationEmail: this.applicationForm.controls.email.value.trim().toLowerCase()
        }
      });
    } finally {
      this.submitting = false;
    }
  }

  private async submitVisitation(): Promise<void> {
    const { fullname, email, phone, preferredRoom } = this.applicationForm.controls;
    if (fullname.invalid || email.invalid || phone.invalid || preferredRoom.invalid ||
        this.visitationScheduleForm.invalid) {
      this.submitMessage = 'Please complete all required fields to schedule your room visit.';
      return;
    }

    const visitDate = this.visitationScheduleForm.controls.preferredVisitDate.value;
    if (visitDate < this.todayIso) {
      this.submitMessage = 'Choose a preferred visit date that is today or later.';
      return;
    }

    const selectedRoomNumber = preferredRoom.value.match(/\d+/)?.[0];
    const selectedRoom = this.rooms.find((room) => String(room.number) === selectedRoomNumber);
    if (!selectedRoom || selectedRoom.status === 'maintenance') {
      this.submitMessage = 'The selected room is not available for visitation. Choose another room.';
      return;
    }

    this.submitting = true;
    try {
      const shared = this.applicationForm.getRawValue();
      const schedule = this.visitationScheduleForm.getRawValue();
      const result = await this.authService.submitRoomVisitation({
        fullname: shared.fullname,
        email: shared.email,
        phone: shared.phone,
        preferredRoom: `Room ${selectedRoom.number}`,
        preferredVisitDate: schedule.preferredVisitDate,
        preferredVisitTime: schedule.preferredVisitTime,
        notes: shared.notes,
        smsConsent: shared.smsConsent
      });
      if (!result.success) {
        this.submitMessage = result.message;
        return;
      }

      this.submitSucceeded = true;
      this.lastSubmittedEmail = shared.email.trim().toLowerCase();
      this.submitMessage = result.message;
      this.visitationScheduleForm.controls.preferredVisitDate.setValue('');
      this.submitted = false;
    } finally {
      this.submitting = false;
    }
  }

  selectRoom(room: Room): void {
    this.applicationForm.controls.preferredRoom.setValue(`Room ${room.number}`);
    this.selectedRoomDetails = room;
    this.showRoomPicker = false;
    if (this.isUpcomingOnly(room) &&
        room.upcomingAvailableDate &&
        !this.applicationForm.controls.desiredMoveInDate.value) {
      this.applicationForm.controls.desiredMoveInDate.setValue(room.upcomingAvailableDate);
    }
  }

  toggleRoomPicker(): void {
    this.showRoomPicker = !this.showRoomPicker;
  }

  goToLogin(): void {
    this.router.navigate(['/login']);
  }

  limitPhoneNumber(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/\D/g, '').slice(0, 11);
    if (input.value !== digitsOnly) {
      input.value = digitsOnly;
      this.applicationForm.controls.phone.setValue(digitsOnly);
    }
  }

  limitEmergencyPhoneNumber(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/\D/g, '').slice(0, 11);
    if (input.value !== digitsOnly) {
      input.value = digitsOnly;
      this.emergencyContactForm.controls.emergencyContactPhone.setValue(digitsOnly);
    }
  }
}
