import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { Component } from '@angular/core';
import { TermsAndConditionsComponent } from './terms-and-conditions.component';
import { TermsConsentService } from './terms-consent.service';
import { termsConsentGuard } from '../auth.guard';

@Component({ template: '', standalone: true })
class DummyTargetComponent {}

describe('TermsAndConditionsComponent', () => {
  let fixture: ComponentFixture<TermsAndConditionsComponent>;
  let component: TermsAndConditionsComponent;
  let termsConsent: TermsConsentService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TermsAndConditionsComponent],
      providers: [
        provideRouter([
          { path: 'terms-and-conditions', component: TermsAndConditionsComponent },
          {
            path: 'tenant-application',
            component: DummyTargetComponent,
            canActivate: [termsConsentGuard]
          }
        ]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParams: { room: '203' },
              queryParamMap: {
                get: (key: string) => (key === 'room' ? '203' : null)
              }
            }
          }
        }
      ]
    }).compileComponents();

    termsConsent = TestBed.inject(TermsConsentService);
    termsConsent.clearAcceptance();

    fixture = TestBed.createComponent(TermsAndConditionsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    termsConsent.clearAcceptance();
  });

  it('disables the acceptance checkboxes and proceed button until the applicant scrolls to the end', () => {
    const page = fixture.nativeElement as HTMLElement;
    const agreeTerms = page.querySelector<HTMLInputElement>('input[name="agreeTerms"]')!;
    const agreePrivacy = page.querySelector<HTMLInputElement>('input[name="agreePrivacy"]')!;
    const guardianConsent = page.querySelector<HTMLInputElement>('input[name="guardianConsent"]')!;
    const proceedButton = page.querySelector<HTMLButtonElement>('button.primary-button')!;

    expect(component.hasScrolledToEnd()).toBeFalse();
    expect(agreeTerms.disabled).toBeTrue();
    expect(agreePrivacy.disabled).toBeTrue();
    expect(guardianConsent.disabled).toBeTrue();
    expect(proceedButton.disabled).toBeTrue();
  });

  it('keeps checkboxes locked when scrolled only partway down', () => {
    const page = fixture.nativeElement as HTMLElement;
    const scrollBox = page.querySelector<HTMLElement>('.terms-scroll-box')!;

    scrollBox.scrollTop = Math.floor((scrollBox.scrollHeight - scrollBox.clientHeight) / 2);
    scrollBox.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();

    const agreeTerms = page.querySelector<HTMLInputElement>('input[name="agreeTerms"]')!;
    expect(component.hasScrolledToEnd()).toBeFalse();
    expect(agreeTerms.disabled).toBeTrue();
  });

  it('unlocks checkboxes at the bottom and navigates to tenant-application with room query params once required boxes are checked', () => {
    const page = fixture.nativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    const scrollBox = page.querySelector<HTMLElement>('.terms-scroll-box')!;
    scrollBox.scrollTop = scrollBox.scrollHeight - scrollBox.clientHeight;
    scrollBox.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();

    const agreeTerms = page.querySelector<HTMLInputElement>('input[name="agreeTerms"]')!;
    const agreePrivacy = page.querySelector<HTMLInputElement>('input[name="agreePrivacy"]')!;
    const proceedButton = page.querySelector<HTMLButtonElement>('button.primary-button')!;

    expect(component.hasScrolledToEnd()).toBeTrue();
    expect(agreeTerms.disabled).toBeFalse();
    expect(agreePrivacy.disabled).toBeFalse();
    expect(proceedButton.disabled).toBeTrue();

    agreeTerms.click();
    fixture.detectChanges();
    expect(proceedButton.disabled).toBeTrue();

    agreePrivacy.click();
    fixture.detectChanges();
    expect(proceedButton.disabled).toBeFalse();

    proceedButton.click();
    expect(termsConsent.hasAcceptedCurrentTerms()).toBeTrue();
    expect(navigateSpy).toHaveBeenCalledOnceWith(['/tenant-application'], {
      queryParams: { room: '203' }
    });
  });

  it('redirects direct /tenant-application navigation to /terms-and-conditions until terms are accepted', async () => {
    const router = TestBed.inject(Router);

    await router.navigate(['/tenant-application'], { queryParams: { room: '101' } });
    expect(router.url).toBe('/terms-and-conditions?room=101');

    termsConsent.markAccepted();
    await router.navigate(['/tenant-application'], { queryParams: { room: '101' } });
    expect(router.url).toBe('/tenant-application?room=101');
  });
});
