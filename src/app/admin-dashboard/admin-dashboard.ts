import { Component, DestroyRef, ElementRef, HostListener, ViewChild, inject, OnInit } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  Room,
  RoomType,
  Tenant,
  TenantService
} from '../tenant-management/tenant.service';
import { FormsModule } from '@angular/forms';
import { takeUntil } from 'rxjs/operators';
import { AuthService, TenantApplication } from '../auth.service';
import { AppNotification, NotificationService, timeAgo } from '../notification.service';
import { NotificationBellComponent } from '../notification-bell/notification-bell.component';
import { Storage, StorageReference, deleteObject, getDownloadURL, ref, uploadBytes } from '@angular/fire/storage';
import { Firestore, collection, collectionData } from '@angular/fire/firestore';
import { MaintenanceRequest, MaintenanceService } from '../maintenance.service';
import { TransferRequest, TransferService } from '../transfer.service';
import { TenantReport, TenantReportService } from '../tenant-report.service';
import { CommunityNotificationService } from '../community-notification.service';
import { compressImageFile } from '../image-compression';
import { SessionTimeoutService } from '../session-timeout.service';
import { UiPreferencesService } from '../ui-preferences.service';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, NotificationBellComponent],
  templateUrl: './admin-dashboard.html',
  styleUrls: ['./admin-dashboard.css']
})
export class AdminDashboard implements OnInit {
  adminName = 'Administrator';
  adminInitials = 'AD';
  readonly today = new Date();
  readonly uiPreferences = inject(UiPreferencesService);
  tenants: Tenant[] = [];
  maintenanceRequests: MaintenanceRequest[] = [];
  applications: TenantApplication[] = [];
  transferRequests: TransferRequest[] = [];
  tenantReports: TenantReport[] = [];
  communityNotificationUnreadCount = 0;
  billingNotifications: AppNotification[] = [];
  recentActivities: AppNotification[] = [];
  readonly timeAgo = timeAgo;
  overdueBillCount = 0;
  payments: Array<{ amount: number; paymentDate: string; method?: string }> = [];
  sidebarOpen: boolean = typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
  dropdownOpen: boolean = false;
  activeNav: string = 'dashboard';
  activeBillingSection: string = '';
  expandedNav: Record<string, boolean> = { billing: false };
  isChildRoute: boolean = false;
  rooms: Room[] = [];
  showAddRoom = false;
  showRemoveRoom = false;
  newRoom = {
    number: null as number | null,
    roomType: 'Single' as RoomType,
    maxOccupancyCapacity: 1,
    monthlyRent: 1200,
    securityDepositAmount: 0,
    description: ''
  };
  readonly roomTypeOptions: RoomType[] = ['Single', 'Shared', 'Suite'];
  readonly roomPhotoLabelSuggestions: string[] = [
    'Living Room',
    'Bedroom',
    'Bathroom / CR',
    'Kitchen',
    'Study Area',
    'Dining Area',
    'Balcony',
    'Hallway',
    'Exterior'
  ];
  roomFormError = '';
  roomPhotos: Array<{ file: File; previewUrl: string; label: string }> = [];
  roomDetailsImageUrls: string[] = [];
  roomDetailsImageLabels: string[] = [];
  roomDetailsPhotos: Array<{ file: File; previewUrl: string; label: string }> = [];
  roomDetailsNotice = '';
  isSavingRoom = false;
  roomToRemove: number | null = null;
  roomRemovalMessage = '';
  roomRemovalFailed = false;
  isRemovingRoom = false;
  selectedRoom: Room | null = null;
  roomDetailsError = '';
  isSavingRoomDetails = false;
  roomDetailsDraft = {
    roomType: 'Single' as RoomType,
    maxOccupancyCapacity: 1,
    monthlyRent: 1200,
    securityDepositAmount: 0,
    description: ''
  };
  Math = Math;

  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly storage = inject(Storage, { optional: true });
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly maintenanceService = inject(MaintenanceService);
  private readonly transferService = inject(TransferService);
  private readonly tenantReportService = inject(TenantReportService);
  private readonly communityNotifications = inject(CommunityNotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sanitizer = inject(DomSanitizer);
  public readonly sessionTimeout = inject(SessionTimeoutService);

  @ViewChild('accountMenu') private accountMenu?: ElementRef<HTMLElement>;

  constructor(public router: Router, private tenantService: TenantService) {}

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.dropdownOpen && !this.accountMenu?.nativeElement.contains(event.target as Node)) {
      this.dropdownOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.dropdownOpen) {
      this.dropdownOpen = false;
      return;
    }
    if (this.selectedRoom && !this.isSavingRoomDetails) {
      this.closeRoomDetails();
    } else if (this.showAddRoom && !this.isSavingRoom) {
      this.closeAddRoom();
    } else if (this.showRemoveRoom && !this.isRemovingRoom) {
      this.showRemoveRoom = false;
    }
  }

  private trustedIcon(markup: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(markup);
  }

  get occupiedRoomCount(): number {
    return this.rooms.filter((room) =>
      room.status !== 'maintenance' && !this.tenantService.isRoomAvailable(room)
    ).length;
  }

  get vacantRoomCount(): number {
    return this.rooms.filter((room) => this.tenantService.isRoomAvailable(room)).length;
  }

  get maintenanceRoomCount(): number {
    return this.rooms.filter(room => room.status === 'maintenance').length;
  }

  get occupancyPercentage(): number {
    return this.rooms.length ? Math.round((this.occupiedRoomCount / this.rooms.length) * 100) : 0;
  }

  getDashboardRoomStatus(room: Room): Room['status'] {
    if (room.status === 'maintenance') {
      return 'maintenance';
    }
    return this.tenantService.isRoomAvailable(room) ? 'vacant' : 'occupied';
  }

  get outstandingTenantCount(): number {
    return this.tenants.filter((tenant) => tenant.balance < 0).length;
  }

  get overduePaymentCount(): number {
    return this.overdueBillCount;
  }

  get currentMonthRevenue(): number {
    const currentMonth = new Date().toISOString().slice(0, 7);
    return this.payments
      .filter((payment) =>
        payment.method !== 'Account Credit' &&
        payment.paymentDate.startsWith(currentMonth)
      )
      .reduce((total, payment) => total + payment.amount, 0);
  }

  get pendingMaintenanceCount(): number {
    return this.maintenanceRequests.filter((request) => request.status === 'Pending').length;
  }

  getBadgeCount(key: string): number {
    switch (key) {
      case 'applications':
        return this.applications.filter(
          (application) => application.status === 'Pending' || application.status === 'Under Review'
        ).length;
      case 'transfers':
        return this.transferRequests.filter((request) => request.status === 'Pending').length;
      case 'billing':
        return this.billingNotifications.filter((notification) =>
          notification.type === 'bills' && !notification.read
        ).length;
      case 'leases':
        return this.tenants.filter((tenant) =>
          tenant.status === 'active' &&
          (tenant.leaseStatus === 'pending' || !tenant.leaseStartDate || !tenant.leaseEndDate)
        ).length;
      case 'maintenance':
        return this.maintenanceRequests.filter((request) => request.status !== 'Resolved').length;
      case 'announcements':
        return this.communityNotificationUnreadCount;
      case 'reports':
        return this.tenantReports.filter(
          (report) => report.status === 'Pending' || report.status === 'Under Review'
        ).length;
      default:
        return 0;
    }
  }

  ngOnInit(): void {
    this.sessionTimeout.startSession();
    this.sessionTimeout.expired$
      .pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.logout());
    this.destroyRef.onDestroy(() => this.sessionTimeout.endSession());

    const user = this.authService.getCurrentUser();
    this.adminName = user?.fullname || user?.email || this.adminName;
    this.adminInitials = this.adminName
      .split(/[\s@]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');

    this.communityNotifications.unreadCount$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (count) => this.communityNotificationUnreadCount = count,
        error: (error) => console.error('Unread notification count could not be loaded:', error)
      });

    this.tenantService.rooms$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(rooms => {
      this.rooms = rooms;
    });
    this.tenantService.tenants$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((tenants) => {
      this.tenants = tenants;
    });
    this.maintenanceService.requests$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((requests) => {
      this.maintenanceRequests = requests;
    });
    this.authService.applications$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((applications) => this.applications = applications);
    this.transferService.requests$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((requests) => this.transferRequests = requests);
    this.tenantReportService.reports$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((reports) => this.tenantReports = reports);
    this.notificationService
      .forUser$(user)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((notifications) => {
        this.recentActivities = notifications;
        this.billingNotifications = notifications.filter(
          (notification) => notification.type === 'bills'
        );
      });
    if (this.isBillingRoute(this.router.url)) {
      this.markBillingNotificationsRead();
    }
    if (this.firestore) {
      collectionData(collection(this.firestore, 'bills'), { idField: 'id' })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (bills) => {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            this.overdueBillCount = (bills as Array<{
              balanceDue?: number;
              amountPaid?: number;
              amount?: number;
              dueDate?: string;
            }>).filter((bill) => {
              const amountPaid = Math.max(0, bill.amountPaid ?? 0);
              const balanceDue = Math.max(
                0,
                bill.balanceDue ?? ((bill.amount ?? 0) - amountPaid)
              );
              if (!bill.dueDate || balanceDue <= 0) return false;
              const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(bill.dueDate);
              if (!parts) return false;
              const dueDate = new Date(
                Number(parts[1]),
                Number(parts[2]) - 1,
                Number(parts[3])
              );
              return dueDate < today;
            }).length;
          },
          error: (error) => console.error('Dashboard overdue bills could not be loaded:', error)
        });
      collectionData(collection(this.firestore, 'payments'))
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
        next: (payments) => this.payments = payments as Array<{
          amount: number;
          paymentDate: string;
          method?: string;
        }>,
        error: (error) => console.error('Dashboard payment totals could not be loaded:', error)
      });
    }

    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event: any) => {
        const url = event.urlAfterRedirects;
        this.isChildRoute = url !== '/admin' && url !== '/admin/' && url.startsWith('/admin');
        const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '');
        const fragment = url.includes('#') ? url.split('#', 2)[1].split(/[?]/, 1)[0] : '';

        if (url === '/admin' || url === '/admin/') {
          this.activeNav = 'dashboard';
        } else if (url.includes('/admin/applications')) {
          this.activeNav = 'applications';
        } else if (url.includes('/admin/tenants')) {
          this.activeNav = 'tenants';
        } else if (url.includes('/admin/leases')) {
          this.activeNav = 'leases';
        } else if (url.includes('/admin/transfers')) {
          this.activeNav = 'transfers';
        } else if (path === '/admin/billing') {
          this.activeNav = 'billing';
          this.expandedNav['billing'] = true;
          this.activeBillingSection = fragment || 'billing-generate';
        } else if (url.includes('/admin/maintenance')) {
          this.activeNav = 'maintenance';
        } else if (url.includes('/admin/announcements')) {
          this.activeNav = 'announcements';
        } else if (url.includes('/admin/reports')) {
          this.activeNav = 'reports';
        } else if (url.includes('/admin/settings')) {
          this.activeNav = 'settings';
        } else if (url.includes('/admin/profile')) {
          this.activeNav = '';
        }

        this.dropdownOpen = false;

        if (path !== '/admin/billing') {
          this.activeBillingSection = '';
        }

        if (this.isBillingRoute(url)) {
          this.markBillingNotificationsRead();
        }

        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          this.sidebarOpen = false;
        }
      });
  }

  onNavItemClick(key: string): void {
    this.activeNav = key;
    if (key === 'billing') {
      this.markBillingNotificationsRead();
      if (!this.sidebarOpen) {
        this.sidebarOpen = true;
        this.expandedNav['billing'] = true;
      } else {
        this.expandedNav['billing'] = !this.expandedNav['billing'];
      }
      this.activeBillingSection = this.activeBillingSection || 'billing-generate';
    }
  }

  toggleNavGroup(key: string, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.expandedNav[key] = !this.expandedNav[key];
  }

  onBillingSectionClick(fragment: string, event?: Event): void {
    event?.stopPropagation();
    this.activeNav = 'billing';
    this.activeBillingSection = fragment;
    this.expandedNav['billing'] = true;
    this.markBillingNotificationsRead();
    const path = this.router.url.split(/[?#]/, 1)[0].replace(/\/+$/, '');
    const currentFragment = this.router.url.includes('#')
      ? this.router.url.split('#', 2)[1].split(/[?]/, 1)[0]
      : '';
    if (path === '/admin/billing' && currentFragment === fragment) {
      event?.preventDefault();
      document.getElementById(fragment)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  openRecentActivity(activity: AppNotification): void {
    if (!activity.read) {
      this.notificationService.markRead(activity.id);
    }
    if (activity.link) {
      void this.router.navigateByUrl(activity.link);
    }
  }

  private markBillingNotificationsRead(): void {
    this.billingNotifications = this.billingNotifications.map((notification) => ({
      ...notification,
      read: true
    }));
    this.notificationService.markTypeRead(this.authService.getCurrentUser(), 'bills');
  }

  private isBillingRoute(url: string): boolean {
    const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '');
    return path === '/admin/billing';
  }

  navItems = [
    {
      key: 'dashboard',
      label: 'Dashboard',
      route: '/admin',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2
                    2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0
                    011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/>
             </svg>`
    },
    {
      key: 'applications',
      label: 'Applications',
      route: '/admin/applications',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5h6"/>
             </svg>`
    },
    {
      key: 'tenants',
      label: 'Tenants',
      route: '/admin/tenants',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10
                    0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0
                    015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0
                    0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
             </svg>`
    },
    {
      key: 'leases',
      label: 'Leases',
      route: '/admin/leases',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M5 13l4 4L19 7M3 6h18M3 18h18"/>
             </svg>`
    },
    {
      key: 'transfers',
      label: 'Room Transfers',
      route: '/admin/transfers',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M8 7h12m0 0l-4-4m4 4l-4 4M16 17H4m0 0l4-4m-4 4l4 4"/>
             </svg>`
    },
    {
      key: 'billing',
      label: 'Billing',
      route: '/admin/billing',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12
                    14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0
                    002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"/>
             </svg>`,
      children: [
        { key: 'billing-generate', label: 'Generate Bill', fragment: 'billing-generate' },
        { key: 'billing-record', label: 'Record Payment', fragment: 'billing-record' },
        { key: 'billing-bills', label: 'Bills', fragment: 'billing-bills' },
        { key: 'billing-pending-verification', label: 'Pending Verification', fragment: 'billing-pending-verification' },
        { key: 'billing-submission-history', label: 'Submission History', fragment: 'billing-submission-history' },
        { key: 'billing-recent-payments', label: 'Recent Payments', fragment: 'billing-recent-payments' }
      ]
    },
    {
      key: 'maintenance',
      label: 'Maintenance',
      route: '/admin/maintenance',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724
                    1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724
                    1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724
                    1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724
                    1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35
                    0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724
                    1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724
                    1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608
                    2.296.07 2.572-1.065z"/>
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
             </svg>`
    },
    {
      key: 'announcements',
      label: 'Announcements',
      route: '/admin/announcements',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18
                    13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1
                    0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988
                    3.988 0 01-1.564-.317z"/>
             </svg>`
    },
    {
      key: 'reports',
      label: 'Reports',
      route: '/admin/reports',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002
                    2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6
                    0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0
                    012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
             </svg>`
    },
    {
      key: 'settings',
      label: 'Settings',
      route: '/admin/settings',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0
                    100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0
                    100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"/>
             </svg>`
    }
  ];

  // Only component-defined SVG literals are trusted here; never pass user content.
  readonly safeNavItems = this.navItems.map((item) => ({
    ...item,
    icon: this.trustedIcon(item.icon)
  }));

  get statusCards() {
    const occupied = this.occupiedRoomCount;
    const total = this.rooms.length;
    const rate = total > 0 ? ((occupied / total) * 100).toFixed(1) : '0';

    return [
      {
        label: 'Occupancy Rate',
        value: `${rate}%`,
        sub: `${occupied} of ${total} units fully occupied`,
        valueColor: 'text-gray-900',
        iconBg: 'bg-red-50',
        iconColor: 'text-red-700',
        icon: this.trustedIcon(`<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                   d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2
                      2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0
                      011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/>
               </svg>`)
      },
      {
        label: 'Overdue Payments',
        value: String(this.overduePaymentCount),
        sub: 'Bills past their due date',
        valueColor: 'text-red-700',
        iconBg: 'bg-red-50',
        iconColor: 'text-red-700',
        icon: this.trustedIcon(`<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                   d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667
                      1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34
                      16c-.77 1.333.192 3 1.732 3z"/>
               </svg>`)
      },
      {
        label: 'Monthly Revenue',
        value: `₱${this.currentMonthRevenue.toLocaleString()}`,
        sub: 'Payments recorded this month',
        valueColor: 'text-gray-900',
        iconBg: 'bg-green-50',
        iconColor: 'text-green-600',
        icon: this.trustedIcon(`<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                   d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343
                      2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11
                      0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
               </svg>`)
      },
      {
        label: 'Pending Requests',
        value: String(this.pendingMaintenanceCount),
        sub: 'Maintenance requests open',
        valueColor: 'text-yellow-600',
        iconBg: 'bg-yellow-50',
        iconColor: 'text-yellow-600',
        icon: this.trustedIcon(`<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                   d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0
                      01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2
                      2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/>
               </svg>`)
      }
    ];
  }

  quickActions = [
    {
      key: 'add-tenant',
      label: 'Add Tenant',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0
                    018 0zM3 20a6 6 0 0112 0v1H3v-1z"/>
             </svg>`
    },
    {
      key: 'record-payment',
      label: 'Record Payment',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002
                    2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0
                    00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/>
             </svg>`
    },
    {
      key: 'generate-bill',
      label: 'Generate Bill',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1
                    1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
             </svg>`
    },
    {
      key: 'post-announcement',
      label: 'Post Announcement',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18
                    13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1
                    0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988
                    3.988 0 01-1.564-.317z"/>
             </svg>`
    }
  ];

  readonly safeQuickActions = this.quickActions.map((action) => ({
    ...action,
    icon: this.trustedIcon(action.icon)
  }));

  onQuickAction(actionKey: string): void {
    switch (actionKey) {
      case 'add-tenant':
        this.router.navigate(['/admin/tenants'], {
          queryParams: { action: 'add' }
        });
        break;
      case 'record-payment':
        this.router.navigate(['/admin/billing'], {
          queryParams: { action: 'record-payment' }
        });
        break;
      case 'generate-bill':
        this.router.navigate(['/admin/billing'], {
          queryParams: { action: 'generate-bill' }
        });
        break;
      case 'post-announcement':
        this.router.navigate(['/admin/announcements'], {
          queryParams: { action: 'post' }
        });
        break;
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

  get remainingRoomPhotoSlots(): number {
    return Math.max(8 - this.roomDetailsImageUrls.length - this.roomDetailsPhotos.length, 0);
  }

  getRoomPhotos(room: Room): string[] {
    return room.imageUrls?.length ? room.imageUrls : room.imageUrl ? [room.imageUrl] : [];
  }

  openRoomDetails(room: Room): void {
    this.selectedRoom = room;
    const roomType = room.roomType ?? (room.number >= 201 ? 'Shared' : 'Single');
    this.roomDetailsDraft = {
      roomType,
      maxOccupancyCapacity: this.tenantService.getRoomCapacity({ ...room, roomType }),
      monthlyRent: room.monthlyRent ?? this.tenantService.getCalculatedRent({
        roomType: room.roomType,
        roomNumber: room.number
      }),
      securityDepositAmount: room.securityDepositAmount ?? 0,
      description: room.description ?? ''
    };
    this.roomDetailsImageUrls = room.imageUrls?.length
      ? [...room.imageUrls]
      : room.imageUrl ? [room.imageUrl] : [];
    this.roomDetailsImageLabels = this.roomDetailsImageUrls.map(
      (_, index) => room.imageLabels?.[index]?.trim() ?? ''
    );
    this.clearRoomDetailsPhotos();
    this.roomDetailsError = '';
    this.roomDetailsNotice = '';
  }

  closeRoomDetails(): void {
    if (this.isSavingRoomDetails) {
      return;
    }
    this.clearRoomDetailsPhotos();
    this.selectedRoom = null;
    this.roomDetailsImageUrls = [];
    this.roomDetailsImageLabels = [];
    this.roomDetailsError = '';
    this.roomDetailsNotice = '';
  }

  async saveRoomDetails(): Promise<void> {
    const room = this.selectedRoom;
    if (!room || this.isSavingRoomDetails) {
      return;
    }
    if (this.roomDetailsDraft.roomType !== 'Single' &&
        (!Number.isInteger(this.roomDetailsDraft.maxOccupancyCapacity) ||
        this.roomDetailsDraft.maxOccupancyCapacity < 1)) {
      this.roomDetailsError = 'Room capacity must be at least one person.';
      return;
    }
    if (this.roomDetailsDraft.roomType === 'Single' && this.selectedRoomOccupantCount > 1) {
      this.roomDetailsError = 'A Single room can only have one occupant.';
      return;
    }
    if (!Number.isFinite(this.roomDetailsDraft.monthlyRent) || this.roomDetailsDraft.monthlyRent < 0 ||
        !Number.isFinite(this.roomDetailsDraft.securityDepositAmount) ||
        this.roomDetailsDraft.securityDepositAmount < 0) {
      this.roomDetailsError = 'Enter a valid monthly rent and non-negative security deposit.';
      return;
    }
    if (this.roomDetailsDraft.maxOccupancyCapacity < this.selectedRoomOccupantCount) {
      this.roomDetailsError = `Capacity cannot be lower than the ${this.selectedRoomOccupantCount} current occupant(s).`;
      return;
    }

    this.isSavingRoomDetails = true;
    this.roomDetailsError = '';
    this.roomDetailsNotice = '';
    const originalUrls = this.selectedRoom?.imageUrls?.length
      ? [...this.selectedRoom.imageUrls]
      : this.selectedRoom?.imageUrl ? [this.selectedRoom.imageUrl] : [];
    const uploadedPhotoRefs: StorageReference[] = [];
    try {
      const uploaded = await this.uploadRoomPhotos(room.number, this.roomDetailsPhotos);
      uploadedPhotoRefs.push(...uploaded.refs);
      const updatedImageUrls = [...this.roomDetailsImageUrls, ...uploaded.urls];
      const updatedImageLabels = [
        ...this.roomDetailsImageUrls.map((_, index) => (this.roomDetailsImageLabels[index] ?? '').trim()),
        ...this.roomDetailsPhotos.map((photo) => photo.label.trim())
      ];
      await this.tenantService.updateRoomDetails(room.number, {
        ...this.roomDetailsDraft,
        imageUrls: updatedImageUrls,
        imageLabels: updatedImageLabels
      });
      this.selectedRoom = {
        ...room,
        ...this.roomDetailsDraft,
        imageUrl: updatedImageUrls[0] ?? '',
        imageUrls: updatedImageUrls,
        imageLabels: updatedImageLabels
      };
      this.roomDetailsImageUrls = updatedImageUrls;
      this.roomDetailsImageLabels = updatedImageLabels;
      this.clearRoomDetailsPhotos();
      const removedUrls = originalUrls.filter((url) => !updatedImageUrls.includes(url));
      const cleanupFailed = await this.deleteRoomPhotoUrls(removedUrls);
      this.roomDetailsNotice = cleanupFailed
        ? 'Room details were saved, but one or more removed photos could not be deleted from Storage.'
        : 'Room details and photos saved.';
    } catch (error) {
      console.error(`Room ${room.number} details could not be saved:`, error);
      const firebaseError = error as { code?: string; message?: string };
      this.roomDetailsError =
        `Room details could not be saved${firebaseError.code ? ` (${firebaseError.code})` : ''}. ` +
        `${firebaseError.message ? 'Check your connection and permissions, then try again.' : ''}`;
      await this.cleanupUploadedRoomPhotos(uploadedPhotoRefs);
    } finally {
      this.isSavingRoomDetails = false;
    }
  }

  openAddRoom(): void {
    this.clearRoomPhotos();
    this.newRoom = {
      number: null,
      roomType: 'Single',
      maxOccupancyCapacity: 1,
      monthlyRent: this.tenantService.getCalculatedRent({
        roomType: 'Single'
      }),
      securityDepositAmount: 0,
      description: ''
    };
    this.roomFormError = '';
    this.showAddRoom = true;
  }

  handleRoomPhotoInput(event: Event, target: 'new' | 'details'): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      this.selectRoomPhotos(Array.from(input.files), target);
    }
    input.value = '';
  }

  handleRoomPhotoDrop(event: DragEvent, target: 'new' | 'details'): void {
    event.preventDefault();
    const files = event.dataTransfer?.files;
    if (files?.length) {
      this.selectRoomPhotos(Array.from(files), target);
    }
  }

  private selectRoomPhotos(files: File[], target: 'new' | 'details'): void {
    const selectedPhotos = target === 'new' ? this.roomPhotos : this.roomDetailsPhotos;
    const existingCount = target === 'new' ? 0 : this.roomDetailsImageUrls.length;
    const maxRoomPhotos = 8;
    const validFiles = files.filter((file) => {
      const valid = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) &&
        file.size <= 20 * 1024 * 1024;
      if (!valid) {
        this.setRoomPhotoError(target, 'Choose JPG, PNG, or WebP images no larger than 20 MB each.');
      }
      return valid;
    });
    const slots = maxRoomPhotos - existingCount - selectedPhotos.length;
    if (slots <= 0) {
      this.setRoomPhotoError(target, `A room can have up to ${maxRoomPhotos} photos.`);
      return;
    }
    if (validFiles.length > slots) {
      this.setRoomPhotoError(target, `A room can have up to ${maxRoomPhotos} photos. Only the remaining spaces were added.`);
    }

    const addedPhotos = validFiles.slice(0, slots).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      label: ''
    }));
    if (target === 'new') {
      this.roomPhotos = [...this.roomPhotos, ...addedPhotos];
    } else {
      this.roomDetailsPhotos = [...this.roomDetailsPhotos, ...addedPhotos];
    }
  }

  private setRoomPhotoError(target: 'new' | 'details', message: string): void {
    if (target === 'new') {
      this.roomFormError = message;
    } else {
      this.roomDetailsError = message;
    }
  }

  removeNewRoomPhoto(index: number): void {
    this.revokePhotoPreview(this.roomPhotos[index]?.previewUrl);
    this.roomPhotos = this.roomPhotos.filter((_, photoIndex) => photoIndex !== index);
  }

  removeRoomDetailsPhoto(index: number): void {
    this.roomDetailsImageUrls = this.roomDetailsImageUrls.filter((_, photoIndex) => photoIndex !== index);
    this.roomDetailsImageLabels = this.roomDetailsImageLabels.filter((_, photoIndex) => photoIndex !== index);
  }

  trackByPhotoIndex(index: number): number {
    return index;
  }

  removePendingRoomDetailsPhoto(index: number): void {
    this.revokePhotoPreview(this.roomDetailsPhotos[index]?.previewUrl);
    this.roomDetailsPhotos = this.roomDetailsPhotos.filter((_, photoIndex) => photoIndex !== index);
  }

  private clearRoomPhotos(): void {
    this.roomPhotos.forEach((photo) => this.revokePhotoPreview(photo.previewUrl));
    this.roomPhotos = [];
  }

  private clearRoomDetailsPhotos(): void {
    this.roomDetailsPhotos.forEach((photo) => this.revokePhotoPreview(photo.previewUrl));
    this.roomDetailsPhotos = [];
  }

  private revokePhotoPreview(url?: string): void {
    if (url?.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  closeAddRoom(): void {
    this.showAddRoom = false;
    this.clearRoomPhotos();
    this.roomFormError = '';
  }

  updateNewRoomType(): void {
    if (this.newRoom.roomType === 'Single') {
      this.newRoom.maxOccupancyCapacity = 1;
    } else if (this.newRoom.maxOccupancyCapacity < 2) {
      this.newRoom.maxOccupancyCapacity = 4;
    }
  }

  updateRoomDetailsType(): void {
    if (this.roomDetailsDraft.roomType === 'Single') {
      this.roomDetailsDraft.maxOccupancyCapacity = 1;
    } else if (this.roomDetailsDraft.maxOccupancyCapacity < 2) {
      this.roomDetailsDraft.maxOccupancyCapacity = 4;
    }
  }

  async addRoom(): Promise<void> {
    if (this.isSavingRoom) {
      return;
    }
    const roomNumber = Number(this.newRoom.number);
    if (!Number.isInteger(roomNumber) || roomNumber <= 0) {
      this.roomFormError = 'Enter a valid positive room number.';
      return;
    }
    if (this.newRoom.roomType !== 'Single' &&
        (!Number.isInteger(this.newRoom.maxOccupancyCapacity) || this.newRoom.maxOccupancyCapacity < 1)) {
      this.roomFormError = 'Room capacity must be at least one person.';
      return;
    }
    if (!Number.isFinite(this.newRoom.monthlyRent) || this.newRoom.monthlyRent < 0 ||
        !Number.isFinite(this.newRoom.securityDepositAmount) ||
        this.newRoom.securityDepositAmount < 0) {
      this.roomFormError = 'Enter a valid monthly rent and non-negative security deposit.';
      return;
    }

    if (this.rooms.some(room => room.number === roomNumber)) {
      this.roomFormError = `Room ${roomNumber} already exists. Choose a different number.`;
      return;
    }

    this.isSavingRoom = true;
    this.roomFormError = '';
    const uploadedPhotoRefs: StorageReference[] = [];
    try {
      const uploaded = await this.uploadRoomPhotos(roomNumber, this.roomPhotos);
      uploadedPhotoRefs.push(...uploaded.refs);

      const wasAdded = await this.tenantService.addRoom({
        number: roomNumber,
        roomType: this.newRoom.roomType,
        maxOccupancyCapacity: this.newRoom.roomType === 'Single' ? 1 : this.newRoom.maxOccupancyCapacity,
        monthlyRent: this.newRoom.monthlyRent,
        securityDepositAmount: this.newRoom.securityDepositAmount,
        imageUrl: uploaded.urls[0],
        imageUrls: uploaded.urls,
        imageLabels: this.roomPhotos.map((photo) => photo.label.trim()),
        description: this.newRoom.description
      });
      if (!wasAdded) {
        this.roomFormError = `Room ${roomNumber} already exists. Choose a different number.`;
        await this.cleanupUploadedRoomPhotos(uploadedPhotoRefs);
        return;
      }

      this.showAddRoom = false;
      this.clearRoomPhotos();
      this.roomFormError = '';
    } catch (error) {
      console.error('Unable to save room and upload its photo.', error);
      const firebaseError = error as { code?: string; message?: string };
      this.roomFormError = `The room could not be saved${firebaseError.code ? ` (${firebaseError.code})` : ''}. ${firebaseError.message ? 'Check the Firebase connection and permissions, then try again.' : ''}`;
      await this.cleanupUploadedRoomPhotos(uploadedPhotoRefs);
    } finally {
      this.isSavingRoom = false;
    }
  }

  private async uploadRoomPhotos(
    roomNumber: number,
    photos: Array<{ file: File; previewUrl: string; label?: string }>
  ): Promise<{ urls: string[]; refs: StorageReference[] }> {
    const storage = this.storage;
    if (photos.length && !storage) {
      throw new Error('Photo uploads are unavailable because Firebase Storage is not configured.');
    }
    const urls: string[] = [];
    const refs: StorageReference[] = [];
    try {
      for (const [index, photo] of photos.entries()) {
        const compressedPhoto = await this.compressRoomPhoto(photo.file);
        const safeFileName = photo.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const photoRef = ref(
          storage!,
          `room-photos/${roomNumber}/${Date.now()}-${index}-${safeFileName}.jpg`
        );
        const uploadedPhoto = await uploadBytes(photoRef, compressedPhoto, {
          contentType: 'image/jpeg'
        });
        refs.push(uploadedPhoto.ref);
        urls.push(await getDownloadURL(uploadedPhoto.ref));
      }
      return { urls, refs };
    } catch (error) {
      await this.cleanupUploadedRoomPhotos(refs);
      throw error;
    }
  }

  private async compressRoomPhoto(file: File): Promise<File> {
    return compressImageFile(
      file,
      1024 * 1024,
      'This photo could not be compressed below 1 MB. Choose a smaller image.'
    );
  }

  private async cleanupUploadedRoomPhotos(photoRefs: StorageReference[]): Promise<void> {
    const results = await Promise.allSettled(photoRefs.map((photoRef) => deleteObject(photoRef)));
    results.forEach((result) => {
      if (result.status === 'rejected') {
        console.error('An unused room photo could not be removed from Firebase Storage:', result.reason);
      }
    });
  }

  private async deleteRoomPhotoUrls(urls: string[]): Promise<boolean> {
    const storage = this.storage;
    if (!urls.length) {
      return false;
    }
    if (!storage) {
      return true;
    }
    const results = await Promise.allSettled(
      urls.map((url) => deleteObject(ref(storage, url)))
    );
    results.forEach((result) => {
      if (result.status === 'rejected') {
        console.error('A removed room photo could not be deleted from Firebase Storage:', result.reason);
      }
    });
    return results.some((result) => result.status === 'rejected');
  }

  async removeRoom(): Promise<void> {
    const roomNumber = Number(this.roomToRemove);
    if (!Number.isSafeInteger(roomNumber) || roomNumber <= 0 || this.isRemovingRoom) {
      return;
    }

    this.roomRemovalMessage = '';
    this.roomRemovalFailed = false;
    this.isRemovingRoom = true;
    try {
      const result = await this.tenantService.removeRoom(roomNumber);
      this.roomRemovalMessage = result.message;
      this.roomToRemove = null;
      this.roomRemovalFailed = !result.photoCleanupComplete;
    } catch (error) {
      console.error(`Room ${roomNumber} could not be removed:`, error);
      this.roomRemovalMessage = error instanceof Error
        ? error.message
        : 'Room could not be removed. Please try again.';
      this.roomRemovalFailed = true;
    } finally {
      this.isRemovingRoom = false;
    }
  }

  logout(): void {
    this.dropdownOpen = false;
    this.sessionTimeout.endSession();
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
