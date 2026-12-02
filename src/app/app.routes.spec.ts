import { routes } from './app.routes';

describe('application routes', () => {
  const allRoutes = routes.flatMap((route) => [route, ...(route.children ?? [])]);

  it('retains public, admin, and tenant pages as loadable lazy components', async () => {
    const expectedPaths = [
      '',
      'login',
      'forgot-password',
      'terms-and-conditions',
      'tenant-application',
      'application-status',
      'activate-account',
      'admin',
      'applications',
      'tenants',
      'leases',
      'transfers',
      'billing',
      'maintenance',
      'announcements',
      'reports',
      'settings',
      'profile',
      'tenant',
      'billing',
      'payments',
      'requests',
      'announcements',
      'profile'
    ];
    const lazyRoutes = allRoutes.filter((route) => typeof route.loadComponent === 'function');

    expect(lazyRoutes.map((route) => route.path)).toEqual(expectedPaths);
    for (const route of lazyRoutes) {
      expect(await route.loadComponent!()).toBeTruthy();
    }
  });
});
