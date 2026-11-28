import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AuthService, MbHmsUser } from '../auth.service';
import { AppNotification, NotificationService } from '../notification.service';
import { NotificationBellComponent } from './notification-bell.component';

describe('NotificationBellComponent', () => {
  let fixture: ComponentFixture<NotificationBellComponent>;
  let component: NotificationBellComponent;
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

  beforeEach(async () => {
    notifications$ = new BehaviorSubject<AppNotification[]>([{
      id: 'bill-notice',
      recipient: 'tenant:tenant@example.com',
      title: 'New bill available',
      message: 'A new bill was added.',
      type: 'bills',
      read: false,
      createdAt: '2026-11-17T00:00:00.000Z'
    }]);
    authService = jasmine.createSpyObj<AuthService>('AuthService', ['getCurrentUser']);
    authService.getCurrentUser.and.returnValue(user);
    notificationService = jasmine.createSpyObj<NotificationService>(
      'NotificationService',
      ['forUser$', 'markRead', 'clearAll']
    );
    notificationService.forUser$.and.returnValue(notifications$.asObservable());
    notificationService.markRead.and.callFake((id) => {
      notifications$.next(notifications$.value.map((item) =>
        item.id === id ? { ...item, read: true } : item
      ));
    });

    await TestBed.configureTestingModule({
      imports: [NotificationBellComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: NotificationService, useValue: notificationService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationBellComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('keeps notifications unread when the bell is opened', () => {
    const bellButton = fixture.nativeElement.querySelector(
      'button[aria-label="Notifications"]'
    ) as HTMLButtonElement;

    expect(component.unreadCount).toBe(1);
    bellButton.click();
    fixture.detectChanges();

    expect(component.open).toBeTrue();
    expect(notificationService.markRead).not.toHaveBeenCalled();
    expect(component.unreadCount).toBe(1);
    expect(fixture.nativeElement.querySelector('button[aria-label="Notifications"] span')
      ?.textContent.trim()).toBe('1');
  });

  it('marks only a clicked notification as read', () => {
    const bellButton = fixture.nativeElement.querySelector(
      'button[aria-label="Notifications"]'
    ) as HTMLButtonElement;
    bellButton.click();
    fixture.detectChanges();

    expect(component.unreadCount).toBe(1);

    const notificationButton = fixture.nativeElement.querySelector(
      '.max-h-\\[24rem\\] button.group'
    ) as HTMLButtonElement;
    notificationButton.click();
    fixture.detectChanges();

    expect(notificationService.markRead).toHaveBeenCalledWith('bill-notice');
    expect(component.unreadCount).toBe(0);
  });
});
