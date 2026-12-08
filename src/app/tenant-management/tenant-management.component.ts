import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { TenantService, Tenant, Room } from './tenant.service';
import { AuthService } from '../auth.service';
import { TenantModalComponent } from './tenant-modal.component';
import { FilterPipe } from './filter.pipe';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-tenant-management',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, FilterPipe, TenantModalComponent],
  templateUrl: './tenant-management.component.html',
  styleUrls: ['./tenant-management.component.css']
})
export class TenantManagementComponent implements OnInit, OnDestroy {
  tenants: Tenant[] = [];
  filteredTenants: Tenant[] = [];
  paginatedTenants: Tenant[] = [];
  selectedTenant: Tenant | null = null;
  isEditing = false;
  showAddModal = false;

  searchQuery = '';
  filterStatus = '';
  sortBy = 'name';
  currentPage = 1;
  itemsPerPage = 10;
  totalPages = 1;

  totalBalance = 0;
  deleteTenantMessage = '';
  deleteTenantFailed = false;
  deletingTenantId: string | null = null;
  Math = Math;
  rooms: Room[] = [];
  tenantForm!: FormGroup;

  // --- Eviction Notice ---
  showEvictionModal: boolean = false;
  showEvictionToast: boolean = false;
  evictionTenant: Tenant | null = null;
  evictionToastTenantName = '';
  today: string = new Date().toISOString().split('T')[0];

  evictionForm = {
    reason: '',
    details: '',
    effectiveDate: '',
    channels: ['In-App'] as string[]
  };

  evictionReasons: string[] = [
    'Non-payment of rent',
    'Lease violation',
    'Property damage',
    'Illegal activity'
  ];

  notifyChannels = [
    {
      key: 'In-App',
      label: 'In-App',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118
                    14.158V11a6 6 0 10-12 0v3.159c0 .538-.214
                    1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
             </svg>`
    },
    {
      key: 'Email',
      label: 'Email',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M3 8l7.89 5.26a2 2 0 002.22 0L21
                    8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2
                    2 0 00-2 2v10a2 2 0 002 2z"/>
             </svg>`
    },
    {
      key: 'SMS',
      label: 'SMS',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2
                    2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012
                    2v8a2 2 0 01-2 2h-5l-5 5v-5z"/>
             </svg>`
    }
  ];

  private readonly sanitizer = inject(DomSanitizer);

  // Only component-defined SVG literals are trusted here; never pass user content.
  readonly safeNotifyChannels: Array<{ key: string; label: string; icon: SafeHtml }> =
    this.notifyChannels.map((channel) => ({
      ...channel,
      icon: this.sanitizer.bypassSecurityTrustHtml(channel.icon)
    }));

  private destroy$ = new Subject<void>();

  constructor(
    private tenantService: TenantService,
    private authService: AuthService,
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.tenantForm = this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', Validators.required],
      address: [''],
      emergencyContactName: ['', [Validators.required, Validators.minLength(2)]],
      emergencyContactRelationship: ['', Validators.required],
      emergencyContactPhone: ['', [Validators.required, Validators.pattern(/^\d{11}$/)]],
      roomNumber: ['', Validators.required],
      roomType: ['Single', Validators.required],
      numberOfOccupants: [1, [Validators.required, Validators.min(1)]],
      maxOccupancyCapacity: [1, [Validators.required, Validators.min(1)]],
      leaseType: ['Regular', Validators.required],
      rentAmount: ['', [Validators.required, Validators.min(0)]],
      actualMoveInDate: [''],
      leaseStartDate: ['', Validators.required],
      leaseEndDate: ['', Validators.required],
      status: ['active', Validators.required],
      balance: [0]
    });
  }

  ngOnInit(): void {
    this.tenantService.tenants$
      .pipe(takeUntil(this.destroy$))
      .subscribe(tenants => {
        this.tenants = tenants;
        this.updateTotalBalance();
        this.applyFilters();
      });

    this.tenantService.rooms$
      .pipe(takeUntil(this.destroy$))
      .subscribe(rooms => {
        this.rooms = rooms;
      });

    this.route.queryParams
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        if (params['action'] === 'add') {
          this.openAddTenantModal();
          this.router.navigate([], {
            relativeTo: this.route,
            queryParams: {},
            replaceUrl: true
          });
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  openAddTenantModal(): void {
    this.selectedTenant = null;
    this.isEditing = false;
    this.tenantForm.reset({
      status: 'active',
      balance: 0,
      roomType: 'Single',
      numberOfOccupants: 1,
      maxOccupancyCapacity: 1,
      leaseType: 'Regular',
      rentAmount: this.tenantService.getCalculatedRent({
        roomType: 'Single'
      })
    });
    this.showAddModal = true;
  }

  viewTenant(tenant: Tenant): void {
    this.selectedTenant = tenant;
    this.isEditing = false;
  }

  editTenant(tenant: Tenant): void {
    this.selectedTenant = { ...tenant };
    this.isEditing = true;
    this.tenantForm.patchValue({
      ...tenant,
      address: tenant.address ?? '',
      emergencyContactName: tenant.emergencyContactName ?? '',
      emergencyContactRelationship: tenant.emergencyContactRelationship ?? '',
      emergencyContactPhone: tenant.emergencyContactPhone ?? '',
      actualMoveInDate: tenant.actualMoveInDate || (tenant.leaseStatus !== 'pending' ? tenant.leaseStartDate : '')
    });
    this.showAddModal = true;
  }

  getActualMoveInDate(tenant: Tenant): string | null {
    if (tenant.actualMoveInDate) {
      return tenant.actualMoveInDate;
    }
    if (tenant.leaseStatus !== 'pending' && tenant.leaseStartDate) {
      return tenant.leaseStartDate;
    }
    return null;
  }

  saveEdit(): void {
    if (this.tenantForm.valid) {
      const formValue = this.tenantForm.value;
      const roomNumber = Number.parseInt(formValue.roomNumber, 10);
      const validation = this.tenantService.validateRoomAssignment({
        roomNumber,
        numberOfOccupants: Number(formValue.numberOfOccupants ?? 1),
        maxOccupancyCapacity: Number(formValue.maxOccupancyCapacity ?? 1),
        excludingTenantId: this.isEditing ? this.selectedTenant?.id : undefined
      });

      if (!validation.isValid) {
        alert(validation.message);
        return;
      }

      const calculatedRent = this.tenantService.getCalculatedRent({
        roomType: formValue.roomType,
        roomNumber
      });

      const requestedOccupants = Number(formValue.numberOfOccupants ?? 1);
      const room = this.tenantService.getRoomsSnapshot().find((item) => item.number === roomNumber);
      const roomRent = room?.monthlyRent ?? calculatedRent;
      const isNewTenant = !this.isEditing;
      const rentAmount = isNewTenant && room
        ? this.tenantService.calculateRoomChargeShare(
          room,
          roomRent,
          requestedOccupants,
          requestedOccupants
        )
        : Number(formValue.rentAmount) || calculatedRent;
      const emergencyName = String(formValue.emergencyContactName ?? '').trim();
      const emergencyRelationship = String(formValue.emergencyContactRelationship ?? '').trim();
      const emergencyPhone = String(formValue.emergencyContactPhone ?? '').trim();
      const payload = {
        ...formValue,
        address: String(formValue.address ?? '').trim(),
        emergencyContactName: emergencyName,
        emergencyContactRelationship: emergencyRelationship,
        emergencyContactPhone: emergencyPhone,
        emergencyContact: emergencyName
          ? `${emergencyName} (${emergencyRelationship}) - ${emergencyPhone}`
          : '',
        actualMoveInDate: formValue.actualMoveInDate || formValue.leaseStartDate || '',
        rentAmount,
        roomType: room?.roomType ?? formValue.roomType ?? 'Single',
        numberOfOccupants: requestedOccupants,
        maxOccupancyCapacity: room
          ? this.tenantService.getRoomCapacity(room)
          : Number(formValue.maxOccupancyCapacity ?? 1),
        leaseType: formValue.leaseType ?? 'Regular'
      };

      if (this.isEditing && this.selectedTenant) {
        this.tenantService.updateTenant(this.selectedTenant.id, payload);
      } else {
        this.tenantService.addTenant(payload);
      }
      this.closeModal();
    }
  }

  async deleteTenant(id: string): Promise<void> {
    if (!confirm('Delete this tenant, their Firestore user profile, and linked Firebase Authentication account? This cannot be undone.')) {
      return;
    }

    this.deleteTenantMessage = '';
    this.deleteTenantFailed = false;
    this.deletingTenantId = id;
    try {
      const result = await this.tenantService.deleteTenant(id);
      this.deleteTenantMessage = result.message;
      this.deleteTenantFailed = result.authAccountDeleted === false;
    } catch (error) {
      console.error(`Tenant ${id} could not be deleted:`, error);
      this.deleteTenantMessage = error instanceof Error
        ? error.message
        : 'Tenant could not be deleted. Please try again.';
      this.deleteTenantFailed = true;
    } finally {
      this.deletingTenantId = null;
    }
  }

  closeModal(): void {
    this.selectedTenant = null;
    this.isEditing = false;
    this.showAddModal = false;
    this.tenantForm.reset();
  }

  // --- Eviction Notice Methods ---
  openEvictionModal(tenant: Tenant): void {
    this.evictionTenant = tenant;
    this.evictionForm = {
      reason: '',
      details: '',
      effectiveDate: '',
      channels: ['In-App']
    };
    this.showEvictionModal = true;
  }

  closeEvictionModal(): void {
    this.showEvictionModal = false;
    this.evictionTenant = null;
  }

  toggleChannel(key: string): void {
    const idx = this.evictionForm.channels.indexOf(key);
    if (idx > -1) {
      this.evictionForm.channels.splice(idx, 1);
    } else {
      this.evictionForm.channels.push(key);
    }
  }

  sendEvictionNotice(): void {
    if (!this.evictionForm.reason || !this.evictionForm.effectiveDate) return;

    this.evictionToastTenantName = this.evictionTenant?.name || 'tenant';
    console.log('Eviction Notice Issued:', {
      tenant: this.evictionTenant?.name,
      room: this.evictionTenant?.roomNumber,
      reason: this.evictionForm.reason,
      details: this.evictionForm.details,
      effectiveDate: this.evictionForm.effectiveDate,
      channels: this.evictionForm.channels,
      issuedAt: new Date().toISOString()
    });

    this.closeEvictionModal();
    this.showEvictionToast = true;
    setTimeout(() => this.showEvictionToast = false, 3500);
  }

  onSearch(): void {
    this.applyFilters();
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.applyFilters();
  }

  onSortChange(): void {
    this.applyFilters();
  }

  private applyFilters(): void {
    let filtered = [...this.tenants];

    if (this.searchQuery) {
      filtered = filtered.filter(tenant =>
        tenant.name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        tenant.email.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        tenant.roomNumber.includes(this.searchQuery) ||
        tenant.phone.includes(this.searchQuery)
      );
    }

    if (this.filterStatus) {
      filtered = filtered.filter(t => t.status === this.filterStatus);
    }

    switch (this.sortBy) {
      case 'room':
        filtered.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
        break;
      case 'balance':
        filtered.sort((a, b) => a.balance - b.balance);
        break;
      case 'registered':
        filtered.sort((a, b) => new Date(b.registeredDate).getTime() - new Date(a.registeredDate).getTime());
        break;
      case 'name':
      default:
        filtered.sort((a, b) => a.name.localeCompare(b.name));
    }

    this.filteredTenants = filtered;
    this.updatePagination();
  }

  private updatePagination(): void {
    this.totalPages = Math.ceil(this.filteredTenants.length / this.itemsPerPage);
    this.currentPage = Math.min(this.currentPage, this.totalPages || 1);
    this.paginatedTenants = this.filteredTenants.slice(
      (this.currentPage - 1) * this.itemsPerPage,
      this.currentPage * this.itemsPerPage
    );
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.updatePagination();
    }
  }

  previousPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.updatePagination();
    }
  }

  private updateTotalBalance(): void {
    this.totalBalance = this.tenants.reduce((sum, tenant) => sum + tenant.balance, 0);
  }
}
