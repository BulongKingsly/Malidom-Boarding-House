import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormGroup } from '@angular/forms';
import { Room, RoomType, Tenant, TenantService } from './tenant.service';
import { EMERGENCY_CONTACT_RELATIONSHIPS } from '../auth.service';

@Component({
  selector: 'app-tenant-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './tenant-modal.component.html',
  styleUrls: ['./tenant-modal.component.css']
})
export class TenantModalComponent {
  @Input() tenantForm!: FormGroup;
  @Input() isEditMode = false;
  @Input() tenant: Tenant | null = null;
  @Input() rooms: Room[] = [];

  leaseTypes = ['Temporary', 'Regular'];
  relationshipOptions = EMERGENCY_CONTACT_RELATIONSHIPS;

  limitEmergencyPhoneNumber(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitsOnly = input.value.replace(/\D/g, '').slice(0, 11);
    if (input.value !== digitsOnly) {
      input.value = digitsOnly;
      this.tenantForm.get('emergencyContactPhone')?.setValue(digitsOnly);
    }
  }

  @Output() submit = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();

  private readonly tenantService = inject(TenantService);

  get availableRooms(): Room[] {
    const requestedOccupants = Number(this.tenantForm.get('numberOfOccupants')?.value ?? 1);
    return this.rooms.filter(
      room =>
        this.tenantService.isRoomAvailable(room, requestedOccupants) ||
        (this.isEditMode && this.tenant?.roomNumber === String(room.number))
    );
  }

  isSelected(room: Room): boolean {
    return this.tenantForm.get('roomNumber')?.value === String(room.number);
  }

  getRoomCapacity(room: Room): number {
    return this.tenantService.getRoomCapacity(room);
  }

  getRoomRentLabel(room: Room): string {
    return room.roomType === 'Shared' ? 'Estimated rent per occupant' : 'Estimated room rent';
  }

  getRoomRent(room: Room): number {
    const totalRent = room.monthlyRent ?? this.tenantService.getCalculatedRent({
      roomType: room.roomType,
      roomNumber: room.number
    });
    const occupants = Number(this.tenantForm.get('numberOfOccupants')?.value ?? 1);
    return this.tenantService.calculateRoomChargeShare(room, totalRent, occupants, occupants);
  }

  selectRoom(room: Room): void {
    const roomType: RoomType = room.roomType ?? 'Single';
    this.tenantForm.patchValue({
      roomNumber: String(room.number),
      roomType,
      maxOccupancyCapacity: this.tenantService.getRoomCapacity(room),
      rentAmount: room.monthlyRent ?? this.tenantService.getCalculatedRent({
        roomType,
        roomNumber: room.number
      })
    });
    this.tenantForm.get('roomNumber')?.markAsTouched();
  }

  onSubmit(): void {
    if (this.tenantForm.valid) {
      this.submit.emit();
    }
  }

  onCancel(): void {
    this.cancel.emit();
  }
}
