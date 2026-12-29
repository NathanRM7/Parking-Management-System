import { Injectable, computed, inject } from '@angular/core';
import { Observable, concat, last, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { DataStore } from '../data/data-store';
import { ParkingLocation } from '../models';
import { newId } from '../utils';

export type LocationPayload = Omit<ParkingLocation, 'id'>;

@Injectable({ providedIn: 'root' })
export class ParkingLocationService {
  private readonly store = inject(DataStore);
  private readonly auth = inject(AuthService);
  readonly locations = this.store.select('locations');

  /** Locations the signed-in user may see. */
  readonly visible = computed<ParkingLocation[]>(() => {
    const user = this.auth.user();
    const all = this.locations();
    if (!user) return [];
    switch (user.role) {
      case 'SUPER_ADMIN':
        return all;
      case 'ADMIN':
        return all.filter((l) => l.tenantId === user.tenantId);
      default: {
        const profiles =
          user.role === 'TECHNICIAN'
            ? this.store.select('employees')()
            : this.store.select('customers')();
        const assigned = profiles.find((p) => p.userId === user.id)?.locationIds ?? [];
        return all.filter((l) => l.tenantId === user.tenantId && assigned.includes(l.id));
      }
    }
  });

  /** Visible locations that currently accept bookings. */
  readonly bookable = computed(() => this.visible().filter((l) => this.acceptsBookings(l)));

  acceptsBookings(location: ParkingLocation): boolean {
    const tenant = this.store
      .select('tenants')()
      .find((t) => t.id === location.tenantId);
    const sub = this.store
      .select('subTenants')()
      .find((s) => s.id === location.subTenantId);
    return (
      location.status === 'ACTIVE' && tenant?.status === 'ACTIVE' && sub?.status !== 'INACTIVE'
    );
  }

  byId(id: string): ParkingLocation | undefined {
    return this.locations().find((l) => l.id === id);
  }

  nameOf(id: string): string {
    return this.byId(id)?.name ?? '—';
  }

  create(payload: LocationPayload): Observable<ParkingLocation> {
    return this.store.create('locations', { ...payload, id: newId('loc') });
  }

  update(id: string, payload: Partial<LocationPayload>): Observable<ParkingLocation> {
    const slotCount = this.store
      .select('slots')()
      .filter((s) => s.locationId === id).length;
    if (payload.totalCapacity !== undefined && payload.totalCapacity < slotCount) {
      return throwError(
        () => new Error(`This location already has ${slotCount} slots. Remove slots first.`),
      );
    }
    return this.store.update('locations', id, payload);
  }

  delete(id: string): Observable<unknown> {
    const busy = this.store
      .select('bookings')()
      .some(
        (b) =>
          b.locationId === id &&
          (b.status === 'CHECKED_IN' ||
            ((b.status === 'CONFIRMED' || b.status === 'PENDING') &&
              new Date(b.expectedExitAt).getTime() > Date.now())),
      );
    if (busy) {
      return throwError(() => new Error('This location has active or upcoming bookings.'));
    }
    const slots = this.store
      .select('slots')()
      .filter((s) => s.locationId === id);
    const profiles = (['employees', 'customers'] as const).flatMap((name) =>
      this.store
        .select(name)()
        .filter((p) => p.locationIds.includes(id))
        .map((p) =>
          this.store.update(name, p.id, { locationIds: p.locationIds.filter((l) => l !== id) }),
        ),
    );
    return concat(
      ...slots.map((s) => this.store.remove('slots', s.id)),
      ...profiles,
      this.store.remove('locations', id),
    ).pipe(last());
  }
}
