import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { AuthService, MbHmsUser } from '../auth.service';
import { AppNotification, NotificationService } from '../notification.service';
import { TenantService } from '../tenant-management/tenant.service';
import { TenantDashboard } from './tenant-dashboard';

describe('TenantDashboard notification badges', () => {
  let fixture: ComponentFixture<TenantDashboard>;
  let component: TenantDashboard;
  let notifications$: BehaviorSubject<AppNotification[]>;
  let notificationService: jasmine.SpyObj<NotificationService>;
  let authService: jasmine.SpyObj<AuthService>;

  const user: MbHmsUser = {
    id: 'tenant-1',
    email: 'tenant@example.com',
    role: 'tenant',
    accountStatus: 'active',
    createdAt: '',
    updatedAt: ''
  };
  const notifications: AppNotification[] = [
    {
      id: 'bill-notice',
      recipient: 'tenant:tenant@example.com',
      title: 'New bill available',
      message: 'A new bill was added.',
      type: 'bills',
      read: false,
      createdAt: '2026-11-17T00:00:00.000Z'
    },
    {
      id: 'announcement-notice',
      recipient: 'tenant:tenant@example.com',
      title: 'Announcement',
      message: 'A new announcement was added.',
      type: 'announcements',
      read: false,
      createdAt: '2026-11-17T00:00:00.000Z'
    },
    {
      id: 'request-notice',
      recipient: 'tenant:tenant@example.com',
      title: 'Maintenance request update',
      message: 'Please provide more information.',
      type: 'requests',
      read: false,
      createdAt: '2026-11-18T00:00:00.000Z'
    }
  ];

  beforeEach(async () => {
    authService = jasmine.createSpyObj<AuthService>(
      'AuthService',
      ['getCurrentUser', 'logout']
    );
    authService.getCurrentUser.and.returnValue(user);
    notificationService = jasmine.createSpyObj<NotificationService>(
      'NotificationService',
      ['forUser$', 'markAllRead', 'markTypeRead', 'markRead', 'clearAll']
    );
    notifications$ = new BehaviorSubject(notifications);
    notificationService.forUser$.and.returnValue(notifications$.asObservable());
    notificationService.markTypeRead.and.callFake((_currentUser, type) => {
      notifications$.next(notifications$.value.map((notification) =>
        notification.type === type ? { ...notification, read: true } : notification
      ));
    });

    await TestBed.configureTestingModule({
      imports: [TenantDashboard],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: NotificationService, useValue: notificationService },
        {
          provide: TenantService,
          useValue: {
            tenants$: of([]),
            calculateRentStatus: jasmine.createSpy('calculateRentStatus')
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TenantDashboard);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows unread bill notifications on Payment History instead of Billing', () => {
    expect(component.getBadgeCount('billing')).toBe(0);
    expect(component.getBadgeCount('payments')).toBe(1);
  });

  it('marks only billing notifications read when Payment History is clicked', () => {
    component.onNavItemClick('payments');

    expect(notificationService.markTypeRead).toHaveBeenCalledWith(user, 'bills');
    expect(notificationService.markAllRead).not.toHaveBeenCalled();
    expect(component.getBadgeCount('payments')).toBe(0);
    expect(component.notifications.find((notification) =>
      notification.id === 'announcement-notice'
    )?.read).toBeFalse();
  });

  it('shows unread request updates on Requests and clears them when opened', () => {
    expect(component.getBadgeCount('requests')).toBe(1);

    component.onNavItemClick('requests');

    expect(notificationService.markTypeRead).toHaveBeenCalledWith(user, 'requests');
    expect(component.getBadgeCount('requests')).toBe(0);
    expect(component.notifications.find((notification) =>
      notification.id === 'announcement-notice'
    )?.read).toBeFalse();
  });

  it('shows the current balance without an overdue label when no bill is overdue', () => {
    component.isDashboardRoute = true;
    component.tenant.balance = -250;
    component.hasOverdueBills = false;
    fixture.detectChanges();

    const pageText = fixture.nativeElement.textContent as string;
    expect(pageText).toContain('-₱250.00');
    expect(pageText).not.toContain('Payment overdue');
    expect(pageText).not.toContain('applied to');
    expect(pageText).not.toContain('remains due');
  });

  it('shows the overdue label when an unpaid bill is past its due date', () => {
    component.isDashboardRoute = true;
    component.tenant.balance = -250;
    component.hasOverdueBills = true;
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent as string).toContain('Payment overdue');
  });

  it('offers lease renewal during the final 45 days and after the lease expires', () => {
    component.isDashboardRoute = true;
    const leaseEnd = new Date();
    leaseEnd.setDate(leaseEnd.getDate() + 3);
    component.tenant = {
      ...component.tenant,
      id: user.id,
      leaseStatus: 'active',
      leaseEndDate: [
        leaseEnd.getFullYear(),
        String(leaseEnd.getMonth() + 1).padStart(2, '0'),
        String(leaseEnd.getDate()).padStart(2, '0')
      ].join('-')
    };
    fixture.detectChanges();

    expect(component.canRequestLeaseRenewal).toBeTrue();
    expect(fixture.nativeElement.textContent as string).toContain('Request lease renewal');
    expect(fixture.nativeElement.querySelector('a[href="/tenant/requests"]')).not.toBeNull();

    component.tenant.leaseEndDate = '2000-01-01';
    fixture.detectChanges();
    expect(component.canRequestLeaseRenewal).toBeTrue();
    expect(component.leaseDaysRemaining).toBe('Ended');
  });

});
