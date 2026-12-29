import { Injectable, computed, inject } from '@angular/core';
import { Observable, concat, last, of, throwError } from 'rxjs';
import { DataStore } from '../data/data-store';
import { ParkingSlot, VehicleType } from '../models';
import { newId } from '../utils';
import { ParkingLocationService } from './parking-location.service';

export type SlotPayload = Omit<ParkingSlot, 'id'>;

const byNumber = (a: ParkingSlot, b: ParkingSlot): number =>
  a.slotNumber.localeCompare(b.slotNumber, undefined, { numeric: true });

@Injectable({ providedIn: 'root' })
export class ParkingSlotService {
  private readonly store = inject(DataStore);
  private readonly locations = inject(ParkingLocationService);
  readonly slots = this.store.select('slots');

  readonly visible = computed(() => {
    const ids = new Set(this.locations.visible().map((l) => l.id));
    return this.slots()
      .filter((s) => ids.has(s.locationId))
      .sort(byNumber);
  });

  forLocation(locationId: string): ParkingSlot[] {
    return this.slots()
      .filter((s) => s.locationId === locationId)
      .sort(byNumber);
  }

  byId(id: string): ParkingSlot | undefined {
    return this.slots().find((s) => s.id === id);
  }

  numberOf(id: string): string {
    return this.byId(id)?.slotNumber ?? '—';
  }

  /** A slot with a vehicle inside or a booking still ahead must not be removed. */
  isInUse(id: string): boolean {
    return this.store
      .select('bookings')()
      .some(
        (b) =>
          b.slotId === id &&
          (b.status === 'CHECKED_IN' ||
            ((b.status === 'CONFIRMED' || b.status === 'PENDING') &&
              new Date(b.expectedExitAt).getTime() > Date.now())),
      );
  }

  isCheckedIn(id: string): boolean {
    return this.store
      .select('bookings')()
      .some((b) => b.slotId === id && b.status === 'CHECKED_IN');
  }

  create(payload: SlotPayload): Observable<ParkingSlot> {
    const error = this.validate(payload);
    if (error) return throwError(() => new Error(error));
    return this.store.create('slots', { ...payload, id: newId('slt') });
  }

  update(id: string, payload: SlotPayload): Observable<ParkingSlot> {
    const current = this.byId(id);
    const error = this.validate(payload, id);
    if (error) return throwError(() => new Error(error));
    if (
      current &&
      this.isCheckedIn(id) &&
      (payload.status !== 'ACTIVE' ||
        payload.availability !== current.availability ||
        payload.type !== current.type ||
        payload.locationId !== current.locationId)
    ) {
      return throwError(() => new Error('A vehicle is parked here. Check it out first.'));
    }
    if (
      current &&
      this.isInUse(id) &&
      (payload.type !== current.type || payload.locationId !== current.locationId)
    ) {
      return throwError(() => new Error('This slot has upcoming bookings.'));
    }
    return this.store.update('slots', id, payload);
  }

  delete(id: string): Observable<void> {
    if (this.isInUse(id)) {
      return throwError(() => new Error('This slot has an active or upcoming booking.'));
    }
    return this.store.remove('slots', id);
  }

  /** Adds or removes slots until the location has exactly the requested number of each type. */
  configure(
    locationId: string,
    counts: Record<VehicleType, number>,
    floor: string,
  ): Observable<unknown> {
    const location = this.locations.byId(locationId);
    if (!location) return throwError(() => new Error('Location not found.'));
    if (counts.BIKE + counts.CAR > location.totalCapacity) {
      return throwError(
        () => new Error(`Total exceeds the location capacity of ${location.totalCapacity}.`),
      );
    }
    const removals: Observable<unknown>[] = [];
    const additions: Observable<unknown>[] = [];
    const existing = this.forLocation(locationId);
    for (const type of ['BIKE', 'CAR'] as const) {
      const current = existing.filter((s) => s.type === type);
      const extra = current.length - counts[type];
      if (extra > 0) {
        const free = current.filter((s) => !this.isInUse(s.id)).reverse();
        if (free.length < extra) {
          return throwError(
            () => new Error(`Only ${free.length} ${type.toLowerCase()} slots are free to remove.`),
          );
        }
        removals.push(...free.slice(0, extra).map((s) => this.store.remove('slots', s.id)));
      }
      // With no floor given, new slots join the floor that already holds this type.
      const newFloor = floor || (current.at(-1)?.floor ?? '');
      const used = new Set(existing.map((s) => s.slotNumber.toUpperCase()));
      for (let added = 0, n = 1; added < -extra; n++) {
        const slotNumber = `${type === 'BIKE' ? 'B' : 'C'}${String(n).padStart(2, '0')}`;
        if (used.has(slotNumber)) continue;
        added++;
        additions.push(
          this.store.create('slots', {
            id: newId('slt'),
            locationId,
            slotNumber,
            type,
            floor: newFloor,
            status: 'ACTIVE',
            availability: 'AVAILABLE',
          }),
        );
      }
    }
    const work = [...removals, ...additions];
    return work.length ? concat(...work).pipe(last()) : of(null);
  }

  private validate(payload: SlotPayload, id?: string): string | null {
    const siblings = this.forLocation(payload.locationId).filter((s) => s.id !== id);
    const location = this.locations.byId(payload.locationId);
    if (!location) return 'Select a parking location.';
    const number = payload.slotNumber.trim().toLowerCase();
    if (siblings.some((s) => s.slotNumber.toLowerCase() === number)) {
      return `Slot ${payload.slotNumber} already exists at this location.`;
    }
    if (siblings.length + 1 > location.totalCapacity) {
      return `The location capacity of ${location.totalCapacity} slots is reached.`;
    }
    return null;
  }
}
