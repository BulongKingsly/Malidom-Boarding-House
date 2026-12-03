import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Firestore } from '@angular/fire/firestore';
import { AuthService, MbHmsUser } from '../auth.service';
import { AdminProfileComponent } from './admin-profile.component';

describe('AdminProfileComponent', () => {
  let fixture: ComponentFixture<AdminProfileComponent>;
  let component: AdminProfileComponent;

  const adminUser: MbHmsUser = {
    id: 'admin-1',
    email: 'admin@example.com',
    fullname: 'Property Manager',
    phone: '09171234567',
    role: 'admin',
    accountStatus: 'active',
    createdAt: '',
    updatedAt: ''
  };

  beforeEach(async () => {
    const authService = jasmine.createSpyObj<AuthService>('AuthService', [
      'getCurrentUser',
      'getCurrentUserWhenReady'
    ]);
    authService.getCurrentUser.and.returnValue(adminUser);
    authService.getCurrentUserWhenReady.and.resolveTo(adminUser);

    await TestBed.configureTestingModule({
      imports: [AdminProfileComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: Firestore, useValue: {} }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('rejects empty display name before saving to Firestore', async () => {
    component.startEdit();
    component.draft.name = '   ';
    await component.saveEdit();

    expect(component.statusMessage).toContain('display name');
    expect(component.saveSuccess).toBeFalse();
  });

  it('rejects phone numbers longer than 30 characters', async () => {
    component.startEdit();
    component.draft.name = 'Property Manager';
    component.draft.phone = '0'.repeat(31);
    await component.saveEdit();

    expect(component.statusMessage).toContain('30 characters');
    expect(component.saveSuccess).toBeFalse();
  });
});
