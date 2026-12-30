import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { CollectionName } from '../models';
import { DataStore } from './data-store';

/**
 * 'assignment' is the signed-in user's own profile, which decides the locations they see:
 * the employee record for a technician, the customer record for a customer.
 */
export type ScreenData = CollectionName | 'assignment';

/** Route data: { load: ['bookings', 'slots'] }. Runs each time the screen is opened. */
export const screenData: ResolveFn<unknown> = (route) => {
  const role = inject(AuthService).user()?.role;
  const own: Partial<Record<string, CollectionName>> = {
    TECHNICIAN: 'employees',
    CUSTOMER: 'customers',
  };
  const names = ((route.data['load'] ?? []) as ScreenData[]).flatMap((name) => {
    if (name !== 'assignment') return [name];
    const profile = own[role ?? ''];
    return profile ? [profile] : [];
  });
  return (
    inject(DataStore)
      .load([...new Set(names)])
      // The interceptor reports the failure; still open the screen.
      .pipe(catchError(() => of(undefined)))
  );
};
