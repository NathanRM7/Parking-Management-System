import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { DataStore } from '../data/data-store';
import { Role } from '../models';
import { PermissionService } from '../services/permission.service';

/** Requires a session and waits for data before any protected page renders. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isLoggedIn()) return router.parseUrl('/login');
  return inject(DataStore)
    .ensureLoaded()
    .pipe(
      map(() => {
        if (auth.user()?.status === 'ACTIVE') return true;
        auth.logout();
        return false;
      }),
    );
};

export const guestGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService).isLoggedIn() ? router.parseUrl('/') : true;
};

/** Route data: { module: 'bookings', action?: 'add' } */
export const permissionGuard: CanActivateFn = (route) => {
  const permissions = inject(PermissionService);
  const router = inject(Router);
  const key: string = route.data['module'] ?? route.paramMap.get('moduleKey') ?? '';
  const allowed = permissions.can(key, route.data['action'] ?? 'view');
  return allowed || router.parseUrl('/no-access');
};

export const homeRedirectGuard: CanActivateFn = () => {
  const permissions = inject(PermissionService);
  return inject(Router).parseUrl(permissions.homePath());
};

/** Picks the layout by role. */
export const roleMatch =
  (...roles: Role[]): CanMatchFn =>
  () => {
    const role = inject(AuthService).user()?.role;
    return !!role && roles.includes(role);
  };
