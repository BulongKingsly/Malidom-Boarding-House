import { Injectable } from '@angular/core';

export const TERMS_VERSION = '1.0';
const TERMS_CONSENT_STORAGE_KEY = `mbhms_applicant_terms_accepted_v${TERMS_VERSION}`;

@Injectable({ providedIn: 'root' })
export class TermsConsentService {
  private acceptedInMemory = false;

  hasAcceptedCurrentTerms(): boolean {
    if (this.acceptedInMemory) {
      return true;
    }

    try {
      const stored = window.sessionStorage?.getItem(TERMS_CONSENT_STORAGE_KEY);
      if (stored === TERMS_VERSION) {
        this.acceptedInMemory = true;
        return true;
      }
    } catch {
      // Ignore storage access failures and fall back to in-memory state.
    }

    return false;
  }

  markAccepted(): void {
    this.acceptedInMemory = true;
    try {
      window.sessionStorage?.setItem(TERMS_CONSENT_STORAGE_KEY, TERMS_VERSION);
    } catch {
      // Ignore storage access failures; in-memory state still allows navigation.
    }
  }

  clearAcceptance(): void {
    this.acceptedInMemory = false;
    try {
      window.sessionStorage?.removeItem(TERMS_CONSENT_STORAGE_KEY);
    } catch {
      // Ignore storage access failures.
    }
  }
}
