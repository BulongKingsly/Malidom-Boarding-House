import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TERMS_VERSION, TermsConsentService } from './terms-consent.service';

@Component({
  selector: 'app-terms-and-conditions',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './terms-and-conditions.component.html',
  styleUrl: './terms-and-conditions.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TermsAndConditionsComponent implements AfterViewInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly termsConsent = inject(TermsConsentService);

  @ViewChild('termsScrollBox') private termsScrollBox?: ElementRef<HTMLElement>;

  readonly termsVersion = TERMS_VERSION;
  readonly effectiveDate = 'December 2, 2026';
  readonly requestedRoom = this.route.snapshot.queryParamMap.get('room');

  readonly hasScrolledToEnd = signal(false);
  readonly scrollProgress = signal(0);
  readonly agreeTerms = signal(false);
  readonly agreePrivacy = signal(false);
  readonly guardianConsent = signal(false);
  readonly validationMessage = signal('');

  readonly canProceed = computed(() =>
    this.hasScrolledToEnd() && this.agreeTerms() && this.agreePrivacy()
  );

  private resizeObserver?: ResizeObserver;

  ngAfterViewInit(): void {
    this.updateScrollState();
    const element = this.termsScrollBox?.nativeElement;
    if (element && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateScrollState());
      this.resizeObserver.observe(element);
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.updateScrollState();
  }

  onTermsScroll(): void {
    this.updateScrollState();
  }

  onAgreeTermsChange(event: Event): void {
    if (!this.hasScrolledToEnd()) {
      this.resetUnscrolledCheckbox(event);
      return;
    }
    const checked = (event.target as HTMLInputElement).checked;
    this.agreeTerms.set(checked);
    if (checked && this.agreePrivacy()) {
      this.validationMessage.set('');
    }
  }

  onAgreePrivacyChange(event: Event): void {
    if (!this.hasScrolledToEnd()) {
      this.resetUnscrolledCheckbox(event);
      return;
    }
    const checked = (event.target as HTMLInputElement).checked;
    this.agreePrivacy.set(checked);
    if (checked && this.agreeTerms()) {
      this.validationMessage.set('');
    }
  }

  onGuardianConsentChange(event: Event): void {
    if (!this.hasScrolledToEnd()) {
      this.resetUnscrolledCheckbox(event);
      return;
    }
    this.guardianConsent.set((event.target as HTMLInputElement).checked);
  }

  proceedToApplication(): void {
    if (!this.hasScrolledToEnd()) {
      this.validationMessage.set(
        'Please scroll down to the end of the Terms and Conditions before checking the boxes.'
      );
      return;
    }
    if (!this.agreeTerms() || !this.agreePrivacy()) {
      this.validationMessage.set(
        'Please check both required boxes to confirm your agreement and data privacy consent.'
      );
      return;
    }

    this.validationMessage.set('');
    this.termsConsent.markAccepted();
    void this.router.navigate(['/tenant-application'], {
      queryParams: this.route.snapshot.queryParams
    });
  }

  private resetUnscrolledCheckbox(event: Event): void {
    (event.target as HTMLInputElement).checked = false;
    this.validationMessage.set(
      'Please scroll down to the end of the Terms and Conditions to unlock these checkboxes.'
    );
  }

  private updateScrollState(): void {
    const element = this.termsScrollBox?.nativeElement;
    if (!element || element.scrollHeight <= 0 || element.clientHeight <= 0) {
      return;
    }

    const maxScrollTop = element.scrollHeight - element.clientHeight;
    if (maxScrollTop <= 4) {
      this.scrollProgress.set(100);
      this.hasScrolledToEnd.set(true);
      this.validationMessage.set('');
      return;
    }

    const currentProgress = Math.min(
      100,
      Math.max(0, Math.round((element.scrollTop / maxScrollTop) * 100))
    );
    this.scrollProgress.set(this.hasScrolledToEnd() ? 100 : currentProgress);

    if (element.scrollTop + element.clientHeight >= element.scrollHeight - 16) {
      this.hasScrolledToEnd.set(true);
      this.scrollProgress.set(100);
      this.validationMessage.set('');
    }
  }
}
