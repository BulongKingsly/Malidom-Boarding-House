import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService, LoginResult } from '../auth.service';
import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let loginSpy: jasmine.Spy;

  beforeEach(async () => {
    localStorage.clear();
    loginSpy = jasmine.createSpy('login');
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login: loginSpy } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('creates the login screen', () => {
    expect(component).toBeTruthy();
  });

  it('uses Firebase Auth login and navigates according to the returned role', async () => {
    const result: LoginResult = {
      success: true,
      redirect: '/admin',
      message: ''
    };
    loginSpy.and.resolveTo(result);
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    component.email = 'admin@example.com';
    component.password = 'secret-password';
    await component.onLogin();

    expect(loginSpy).toHaveBeenCalledOnceWith('admin@example.com', 'secret-password');
    expect(navigateSpy).toHaveBeenCalledOnceWith(['/admin']);
  });

  it('displays the Firebase authentication error without a local credential fallback', async () => {
    loginSpy.and.resolveTo({
      success: false,
      redirect: null,
      message: 'Incorrect email or password.'
    });
    component.email = 'unknown@example.com';
    component.password = 'not-a-password';

    await component.onLogin();

    expect(component.loginError).toBeTrue();
    expect(component.loginMessage).toBe('Incorrect email or password.');
  });
});
