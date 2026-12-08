import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  OnInit,
  ViewChild,
  inject,
  runInInjectionContext
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { SessionTimeoutService } from '../session-timeout.service';
import { AuthService } from '../auth.service';
import { TenantService } from '../tenant-management/tenant.service';
import { TenantReport, TenantReportService } from '../tenant-report.service';
import { AppNotification, NotificationService, timeAgo } from '../notification.service';
import { NotificationBellComponent } from '../notification-bell/notification-bell.component';
import { Firestore, collection, collectionData, query, where } from '@angular/fire/firestore';
import { CommunityNotificationService } from '../community-notification.service';
import { UiPreferencesService } from '../ui-preferences.service';

@Component({
  selector: 'app-tenant-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NotificationBellComponent],
  templateUrl: './tenant-dashboard.html',
  styleUrls: ['./tenant-dashboard.css']
})
export class TenantDashboard implements OnInit {

  sidebarOpen = typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
  dropdownOpen = false;
  activeNav = 'dashboard';
  activeTab = 'all';
  isDashboardRoute = true;
  readonly uiPreferences = inject(UiPreferencesService);


  tenant = {
    id: '',
    name: 'Tenant',
    roomNumber: '',
    balance: 0,
    leaseStatus: '' as 'pending' | 'active' | '',
    leaseEndDate: '',
    lastPayment: '',
    nextDueDate: ''
  };

  notifications: AppNotification[] = [];
  leaseRenewalReports: TenantReport[] = [];
  readonly timeAgo = timeAgo;
  initials = 'TR';
  hasOverdueBills = false;
  private billingNotificationCount = 0;
  private requestNotificationCount = 0;

  private readonly auth = inject(AuthService);
  private readonly tenantService = inject(TenantService);
  private readonly tenantReportService = inject(TenantReportService);
  private readonly notificationService = inject(NotificationService);
  private readonly communityNotifications = inject(CommunityNotificationService);
  private readonly firestore = inject(Firestore, { optional: true });
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly sanitizer = inject(DomSanitizer);

  @ViewChild('accountMenu') private accountMenu?: ElementRef<HTMLElement>;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.dropdownOpen && !this.accountMenu?.nativeElement.contains(event.target as Node)) {
      this.dropdownOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.dropdownOpen = false;
  }

  navItems = [
    {
      key: 'dashboard',
      label: 'Dashboard',
      route: '/tenant',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2
                    2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0
                    011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/>
             </svg>`
    },
    {
      key: 'billing',
      label: 'Billing',
      route: '/tenant/billing',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1
                    1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
             </svg>`
    },
    {
      key: 'payments',
      label: 'Payment History',
      route: '/tenant/payments',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002
                    2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0
                    00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/>
             </svg>`
    },
    {
      key: 'announcements',
      label: 'Announcements',
      route: '/tenant/announcements',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-4-5.7V5a2
                    2 0 00-4 0v.3A6 6 0 006 11v3.2a2 2 0 01-.6 1.4L4 17h5m6
                    0v1a3 3 0 11-6 0v-1m6 0H9"/>
             </svg>`
    },
    {
      key: 'requests',
      label: 'Requests',
      route: '/tenant/requests',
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
      key: 'profile',
      label: 'Profile',
      route: '/tenant/profile',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
             </svg>`
    }
  ];

  quickActions = [
    {
      label: 'Pay Bill',
      route: '/tenant/billing',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002
                    2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0
                    00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/>
             </svg>`
    },
    {
      label: 'Request Maintenance',
      route: '/tenant/requests',
      icon: `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0
                    002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0
                    001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0
                    00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0
                    00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0
                    00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0
                    00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0
                    001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608
                    2.296.07 2.572-1.065z"/>
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                 d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
             </svg>`
    }
  ];

  // Only component-defined SVG literals are trusted here; never pass user content.
  readonly safeNavItems = this.navItems.map((item) => ({
    ...item,
    icon: this.sanitizer.bypassSecurityTrustHtml(item.icon)
  }));
  readonly safeQuickActions = this.quickActions.map((action) => ({
    ...action,
    icon: this.sanitizer.bypassSecurityTrustHtml(action.icon)
  }));

  get filteredNotifications() {
    if (this.activeTab === 'all') return this.notifications;
    return this.notifications.filter(n => n.type === this.activeTab);
  }

  getBadgeCount(key: string): number {
    if (key === 'announcements') {
      return this.communityNotificationUnreadCount;
    }
    if (key === 'requests') {
      return this.requestNotificationCount;
    }
    return key === 'payments' ? this.billingNotificationCount : 0;
  }

  communityNotificationUnreadCount = 0;

  onNavItemClick(key: string): void {
    this.activeNav = key;
    if (key === 'payments') {
      this.billingNotificationCount = 0;
      this.notificationService.markTypeRead(this.auth.getCurrentUser(), 'bills');
    } else if (key === 'requests') {
      this.markRequestNotificationsRead();
    }
  }

  get leaseDaysRemaining(): number | string {
    if (this.tenant.leaseStatus === 'pending') {
      return 'Pending';
    }
    const daysRemaining = this.daysUntilLeaseEnd;
    if (daysRemaining === null) {
      return '—';
    }
    return daysRemaining < 0 ? 'Ended' : daysRemaining;
  }

  get isLeaseEnded(): boolean {
    const daysRemaining = this.daysUntilLeaseEnd;
    return daysRemaining !== null && daysRemaining < 0;
  }

  get daysUntilLeaseEnd(): number | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(this.tenant.leaseEndDate)) {
      return null;
    }
    const [year, month, day] = this.tenant.leaseEndDate.split('-').map(Number);
    const parsedEndDate = new Date(Date.UTC(year, month - 1, day));
    if (parsedEndDate.toISOString().slice(0, 10) !== this.tenant.leaseEndDate) {
      return null;
    }
    const leaseEnd = parsedEndDate.getTime();
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const days = (leaseEnd - today) / 86_400_000;
    return Number.isInteger(days) ? days : null;
  }

  get hasPendingLeaseRenewal(): boolean {
    return this.leaseRenewalReports.some((report) =>
      report.status === 'Pending' || report.status === 'Under Review'
    );
  }

  get canRequestLeaseRenewal(): boolean {
    const daysRemaining = this.daysUntilLeaseEnd;
    return this.tenant.leaseStatus === 'active' &&
      Boolean(this.tenant.id) &&
      daysRemaining !== null &&
      daysRemaining <= 45 &&
      !this.hasPendingLeaseRenewal;
  }

  get minimumRenewalEndDate(): string {
    if (!this.tenant.leaseEndDate) {
      return '';
    }
    return this.addDaysToDate(this.tenant.leaseEndDate, 1);
  }

  constructor(
    private router: Router,
    public sessionTimeout: SessionTimeoutService
  ) {}

  ngOnInit(): void {
    this.sessionTimeout.startSession();
    this.sessionTimeout.expired$
      .pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.logout());
    this.destroyRef.onDestroy(() => this.sessionTimeout.endSession());

    const user = this.auth.getCurrentUser();
    if (user) {
      this.tenant.name = user.fullname || user.email || 'Tenant';
      this.initials = this.tenant.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join('');
    }

    this.tenantService.tenants$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((tenants) => {
        const account = user
          ? tenants.find((item) =>
              item.email.trim().toLowerCase() === user.email.trim().toLowerCase()
            )
          : undefined;
        if (account) {
          this.tenant = {
            ...this.tenant,
            id: account.id,
            name: account.name,
            roomNumber: account.roomNumber,
            balance: account.balance,
            leaseStatus: account.leaseStatus ?? '',
            leaseEndDate: account.leaseEndDate
          };
        }
      });

    this.tenantReportService.reports$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((reports) => {
        this.leaseRenewalReports = reports
          .filter((report) => report.type === 'Lease Renewal')
          .sort((first, second) => second.date.localeCompare(first.date));
      });

    const firestore = this.firestore;
    if (firestore && user) {
      const { payments$, bills$ } = runInInjectionContext(this.injector, () => {
        const paymentsQuery = query(
          collection(firestore, 'payments'),
          where('tenantId', '==', user.id)
        );
        const billsQuery = query(
          collection(firestore, 'bills'),
          where('tenantId', '==', user.id)
        );
        return {
          payments$: collectionData(paymentsQuery),
          bills$: collectionData(billsQuery)
        };
      });

      payments$
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (payments) => {
            const latestPayment = [...payments]
              .map((payment) => payment as { paymentDate: string })
              .sort((first, second) => second.paymentDate.localeCompare(first.paymentDate))[0];
            this.tenant.lastPayment = latestPayment?.paymentDate ?? '';
          },
          error: (error) => console.error('Tenant payment summary could not be loaded:', error)
        });

      bills$
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (bills) => {
            const billRecords = bills as Array<{
                amount?: number;
                amountPaid?: number;
                balanceDue?: number;
                dueDate: string;
                status: string;
              }>;
            this.hasOverdueBills = billRecords.some((bill) => {
              const amountPaid = Math.max(bill.amountPaid ?? 0, 0);
              const balanceDue = Math.max(
                bill.balanceDue ?? ((bill.amount ?? 0) - amountPaid),
                0
              );
              return balanceDue > 0 &&
                this.tenantService.calculateRentStatus({
                  billedAmount: amountPaid + balanceDue,
                  paidAmount: amountPaid,
                  dueDate: bill.dueDate
                }) === 'Overdue';
            });
            const nextBill = billRecords
              .filter((bill) => bill.status === 'Unpaid')
              .sort((first, second) => first.dueDate.localeCompare(second.dueDate))[0];
            this.tenant.nextDueDate = nextBill?.dueDate ?? '';
          },
          error: (error) => console.error('Tenant billing summary could not be loaded:', error)
        });
    }

    this.notificationService
      .forUser$(user)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((items) => {
        this.notifications = items;
        this.billingNotificationCount = items.filter((item) =>
          item.type === 'bills' && !item.read
        ).length;
        this.requestNotificationCount = items.filter((item) =>
          this.isRequestUpdateNotification(item) && !item.read
        ).length;
      });

    this.communityNotifications.unreadCount$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (count) => this.communityNotificationUnreadCount = count,
        error: (error) => console.error('Unread notification count could not be loaded:', error)
      });

    this.checkRoute(this.router.url);
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe((e: NavigationEnd) => {
        this.dropdownOpen = false;
        this.checkRoute(e.urlAfterRedirects);
      });
  }

  private checkRoute(url: string): void {
    this.isDashboardRoute = url === '/tenant' || url === '/tenant/';
    const item = this.navItems.find(i => url.startsWith(i.route) && i.route !== '/tenant');
    if (item) this.activeNav = item.key;
    else if (url === '/tenant' || url === '/tenant/') this.activeNav = 'dashboard';
    if (this.isPaymentHistoryRoute(url)) {
      this.billingNotificationCount = 0;
      this.notificationService.markTypeRead(this.auth.getCurrentUser(), 'bills');
    } else if (this.isRequestsRoute(url)) {
      this.markRequestNotificationsRead();
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      this.sidebarOpen = false;
    }
  }

  private markRequestNotificationsRead(): void {
    this.requestNotificationCount = 0;
    this.notificationService.markTypeRead(this.auth.getCurrentUser(), 'requests');
    this.notifications
      .filter((item) =>
        !item.read && item.type === 'bills' && this.isBillingExtensionNotification(item)
      )
      .forEach((item) => this.notificationService.markRead(item.id));
  }

  private isRequestUpdateNotification(item: AppNotification): boolean {
    return item.type === 'requests' ||
      (item.type === 'bills' && this.isBillingExtensionNotification(item));
  }

  private isBillingExtensionNotification(item: AppNotification): boolean {
    return /^billing extension\b/i.test(item.title);
  }

  private isPaymentHistoryRoute(url: string): boolean {
    const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '');
    return path === '/tenant/payments';
  }

  private isRequestsRoute(url: string): boolean {
    const path = url.split(/[?#]/, 1)[0].replace(/\/+$/, '');
    return path === '/tenant/requests';
  }

  private addDaysToDate(value: string, days: number): string {
    const date = new Date(`${value}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  logout(): void {
    this.dropdownOpen = false;
    this.sessionTimeout.endSession();
    void this.auth.logout();
    this.router.navigate(['/login']);
  }
}
