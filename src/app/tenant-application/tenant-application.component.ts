import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AuthService } from '../auth.service';
import { Room, TenantService } from '../tenant-management/tenant.service';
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
  submitMessage = '';
  submitSucceeded = false;
  showRoomPicker = false;
  private rooms: Room[] = [];
  selectedRoomDetails: Room | null = null;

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

  constructor() {
    let requestedRoomNumber = this.route.snapshot.queryParamMap.get('room');
    this.tenantService.rooms$.subscribe((rooms) => {
      this.rooms = rooms;

      const requestedRoom = requestedRoomNumber
        ? this.availableRooms.find((room) => String(room.number) === requestedRoomNumber)
        : undefined;
      if (requestedRoom) {
        this.applicationForm.controls.preferredRoom.setValue(`Room ${requestedRoom.number}`);
        this.selectedRoomDetails = requestedRoom;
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
    });
  }

  get availableRooms(): Room[] {
    const requestedOccupants = Number(this.applicationForm.controls.numberOfOccupants.value ?? 1);
    return this.rooms.filter((room) =>
      this.tenantService.isRoomAvailable(room, requestedOccupants)
    );
  }

  get selectedRoomRentShare(): number {
    const room = this.selectedRoomDetails;
    if (!room) {
      return 0;
    }
    const totalRent = room.monthlyRent ?? this.tenantService.getCalculatedRent({
      roomType: room.roomType,
      roomNumber: room.number
    });
    const occupants = Number(this.applicationForm.controls.numberOfOccupants.value ?? 1);
    return this.tenantService.calculateRoomChargeShare(room, totalRent, occupants, occupants);
  }

  get selectedRoomDepositShare(): number {
    const room = this.selectedRoomDetails;
    if (!room) {
      return 0;
    }
    const occupants = Number(this.applicationForm.controls.numberOfOccupants.value ?? 1);
    return this.tenantService.calculateRoomChargeShare(
      room,
      room.securityDepositAmount ?? 0,
      occupants,
      occupants
    );
  }

  get selectedRoomRentDescription(): string {
    return this.selectedRoomDetails?.roomType === 'Shared'
      ? 'Estimated monthly rent share'
      : 'Estimated monthly room rent';
  }

  get selectedRoomDepositDescription(): string {
    return this.selectedRoomDetails?.roomType === 'Shared'
      ? 'Estimated security deposit share'
      : 'Estimated room security deposit';
  }

  roomCapacity(room: Room): number {
    return this.tenantService.getRoomCapacity(room);
  }

  async onSubmit(): Promise<void> {
    this.submitted = true;
    this.submitMessage = '';
    this.submitSucceeded = false;

    if (this.applicationForm.invalid) {
      this.submitMessage = 'Please complete all required fields with valid information.';
      return;
    }

    const selectedRoomNumber = this.applicationForm.controls.preferredRoom.value.match(/\d+/)?.[0];
    const selectedRoom = this.rooms.find((room) => String(room.number) === selectedRoomNumber);
    if (!selectedRoom ||
        !this.tenantService.isRoomAvailable(
          selectedRoom,
          Number(this.applicationForm.controls.numberOfOccupants.value ?? 1)
        )) {
      this.submitMessage = 'The selected room no longer has enough available capacity. Choose another room.';
      return;
    }

    const result = await this.authService.submitTenantApplication(this.applicationForm.getRawValue());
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
  }

  selectRoom(room: Room): void {
    this.applicationForm.controls.preferredRoom.setValue(`Room ${room.number}`);
    this.selectedRoomDetails = room;
    this.showRoomPicker = false;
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
}
