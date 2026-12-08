import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';
import { TermsConsentService } from './terms-and-conditions/terms-consent.service';

export const authGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const currentUser = await authService.getCurrentUserWhenReady();
  if (currentUser) {
    return true;
  }

  router.navigate(['/login']);
  return false;
};

export const adminGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const currentUser = await authService.getCurrentUserWhenReady();
  if (currentUser?.role === 'admin' && currentUser.accountStatus === 'active') {
    return true;
  }

  router.navigate(['/login']);
  return false;
};

export const tenantGuard: CanActivateFn = async () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const currentUser = await authService.getCurrentUserWhenReady();
  if (currentUser?.role === 'tenant' && currentUser.accountStatus === 'active') {
    return true;
  }

  router.navigate(['/login']);
  return false;
};

export const termsConsentGuard: CanActivateFn = (route) => {
  const termsConsent = inject(TermsConsentService);
  const router = inject(Router);

  if (route.queryParamMap.get('mode') === 'visit' || termsConsent.hasAcceptedCurrentTerms()) {
    return true;
  }

  return router.createUrlTree(['/terms-and-conditions'], {
    queryParams: route.queryParams
  });
};
