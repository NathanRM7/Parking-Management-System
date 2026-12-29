import { Injectable, computed, inject } from '@angular/core';
import { Observable, map, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { DataStore } from '../data/data-store';
import {
  Booking,
  CreateBookingRequest,
  GridSlot,
  ParkingSlot,
  SlotDisplayStatus,
  TimeWindow,
} from '../models';
import { addHours, localDate, randomCode } from '../utils';
import { CustomerService } from './customer.service';
import { ParkingLocationService } from './parking-location.service';
import { ParkingSlotService } from './parking-slot.service';
import { PricingService } from './pricing.service';

const MINUTE = 60_000;
/** A booking may start slightly in the past (time spent filling in the form). */
const PAST_GRACE = 15 * MINUTE;
export const EARLY_CHECK_IN_MINUTES = 60;

const HOLDS_SLOT: readonly Booking['status'][] = ['PENDING', 'CONFIRMED', 'CHECKED_IN'];

const overlaps = (booking: Booking, window: TimeWindow): boolean =>
  new Date(booking.entryAt) < window.end && new Date(booking.expectedExitAt) > window.start;

export const nowWindow = (): TimeWindow => {
  const start = new Date();
  return { start, end: addHours(start, 1) };
};

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly store = inject(DataStore);
  private readonly auth = inject(AuthService);
  private readonly locations = inject(ParkingLocationService);
  private readonly slots = inject(ParkingSlotService);
  private readonly pricing = inject(PricingService);
  private readonly customers = inject(CustomerService);

  readonly bookings = this.store.select('bookings');

  /** Customers see their own bookings; staff see those at their locations. */
  readonly visible = computed(() => {
    const newestFirst = [...this.bookings()].sort((a, b) => b.entryAt.localeCompare(a.entryAt));
    if (this.auth.user()?.role === 'CUSTOMER') {
      const id = this.customers.current()?.id;
      return newestFirst.filter((b) => b.customerId === id);
    }
    const ids = new Set(this.locations.visible().map((l) => l.id));
    return newestFirst.filter((b) => ids.has(b.locationId));
  });

  byId(id: string): Booking | undefined {
    const wanted = id.trim().toUpperCase();
    return this.bookings().find((b) => b.id.toUpperCase() === wanted);
  }

  isToday(booking: Booking): boolean {
    return localDate(booking.entryAt) === localDate();
  }

  // ---------- availability ----------

  slotStatus(slot: ParkingSlot, window: TimeWindow = nowWindow()): SlotDisplayStatus {
    if (slot.status === 'INACTIVE') return 'INACTIVE';
    if (slot.availability === 'MAINTENANCE') return 'MAINTENANCE';
    const holding = this.bookings().filter(
      (b) => b.slotId === slot.id && HOLDS_SLOT.includes(b.status),
    );
    if (slot.availability === 'OCCUPIED') {
      const parked = holding.find((b) => b.status === 'CHECKED_IN');
      // An overstaying vehicle keeps the slot; a walk-in without a booking keeps it for today.
      const until = parked
        ? Math.max(new Date(parked.expectedExitAt).getTime(), Date.now() + PAST_GRACE)
        : new Date(`${localDate()}T23:59:59`).getTime();
      if (window.start.getTime() < until) return 'OCCUPIED';
    }
    const clash = holding.filter((b) => overlaps(b, window));
    if (clash.some((b) => b.status === 'CHECKED_IN')) return 'OCCUPIED';
    if (clash.length || slot.availability === 'RESERVED') return 'RESERVED';
    return 'AVAILABLE';
  }

  grid(locationId: string, window: TimeWindow = nowWindow()): GridSlot[] {
    return this.slots.forLocation(locationId).map((slot) => {
      const status = this.slotStatus(slot, window);
      const booking =
        this.bookings()
          .filter((b) => b.slotId === slot.id && HOLDS_SLOT.includes(b.status))
          .find((b) => b.status === 'CHECKED_IN' || overlaps(b, window)) ?? null;
      return { slot, status, booking };
    });
  }

  // ---------- booking lifecycle ----------

  create(request: CreateBookingRequest): Observable<Booking> {
    const slot = this.slots.byId(request.slotId);
    const location = this.locations.visible().find((l) => l.id === request.locationId);
    const start = new Date(request.entryAt);
    const quote = this.pricing.quote(request.durationHours);

    if (!location || !this.locations.acceptsBookings(location)) {
      return this.fail('This parking location is not accepting bookings.');
    }
    if (!slot || slot.locationId !== location.id || slot.type !== request.vehicleType) {
      return this.fail('Select a slot that matches the location and vehicle type.');
    }
    if (Number.isNaN(start.getTime()) || start.getTime() < Date.now() - PAST_GRACE) {
      return this.fail('The entry time is in the past.');
    }
    if (!quote) {
      return this.fail(`Choose a duration of up to ${this.pricing.maxHours()} hours.`);
    }
    const end = addHours(start, request.durationHours);
    if (this.slotStatus(slot, { start, end }) !== 'AVAILABLE') {
      return this.fail(`Slot ${slot.slotNumber} is not available for that time.`);
    }

    const user = this.auth.user()!;
    const needsApproval = location.requiresApproval && user.role === 'CUSTOMER';
    let id: string;
    do id = `BK-${localDate(start).replace(/-/g, '')}-${randomCode(5)}`;
    while (this.byId(id));

    return this.store.create('bookings', {
      ...request,
      id,
      reference: randomCode(16),
      // A customer can only ever book for themselves.
      customerId:
        user.role === 'CUSTOMER' ? (this.customers.current()?.id ?? null) : request.customerId,
      entryAt: start.toISOString(),
      expectedExitAt: end.toISOString(),
      amount: quote.amount,
      status: needsApproval ? 'PENDING' : 'CONFIRMED',
      actualEntryAt: null,
      actualExitAt: null,
      createdBy: user.id,
      createdAt: new Date().toISOString(),
    });
  }

  approve(id: string): Observable<Booking> {
    if (this.byId(id)?.status !== 'PENDING')
      return this.fail('Only pending bookings can be approved.');
    return this.store.update('bookings', id, { status: 'CONFIRMED' });
  }

  canBeCancelled(booking: Booking): boolean {
    return booking.status === 'PENDING' || booking.status === 'CONFIRMED';
  }

  cancel(id: string): Observable<Booking> {
    const booking = this.visible().find((b) => b.id === id);
    if (!booking || !this.canBeCancelled(booking)) {
      return this.fail('This booking can no longer be cancelled.');
    }
    return this.store.update('bookings', id, { status: 'CANCELLED' });
  }

  delete(id: string): Observable<void> {
    if (this.byId(id)?.status === 'CHECKED_IN') {
      return this.fail('Check the vehicle out before deleting this booking.');
    }
    return this.store.remove('bookings', id);
  }

  // ---------- gate ----------

  /** Reason the booking cannot be checked in, or null when it can. */
  checkInProblem(booking: Booking): string | null {
    if (!this.atMyLocation(booking)) return 'This booking is for a location not assigned to you.';
    switch (booking.status) {
      case 'CHECKED_IN':
        return 'This booking is already checked in.';
      case 'CHECKED_OUT':
        return 'This booking has already been completed.';
      case 'CANCELLED':
        return 'This booking was cancelled.';
      case 'PENDING':
        return 'This booking is waiting for approval.';
    }
    const now = Date.now();
    if (now < new Date(booking.entryAt).getTime() - EARLY_CHECK_IN_MINUTES * MINUTE) {
      return `Too early. Check-in opens ${EARLY_CHECK_IN_MINUTES} minutes before the entry time.`;
    }
    if (now >= new Date(booking.expectedExitAt).getTime()) return 'This booking has expired.';
    const slot = this.slots.byId(booking.slotId);
    if (!slot) return 'The assigned slot no longer exists.';
    if (slot.status === 'INACTIVE') return 'The assigned slot is inactive.';
    if (slot.availability === 'MAINTENANCE') return 'The assigned slot is under maintenance.';
    if (slot.availability === 'OCCUPIED' || this.slots.isCheckedIn(slot.id)) {
      return `Slot ${slot.slotNumber} is occupied by another vehicle.`;
    }
    return null;
  }

  checkOutProblem(booking: Booking): string | null {
    if (!this.atMyLocation(booking)) return 'This booking is for a location not assigned to you.';
    if (booking.status === 'CHECKED_OUT') return 'This booking is already checked out.';
    if (booking.status !== 'CHECKED_IN') return 'This vehicle has not checked in.';
    return null;
  }

  checkIn(id: string): Observable<Booking> {
    const booking = this.byId(id);
    if (!booking) return this.fail('Booking not found.');
    const problem = this.checkInProblem(booking);
    if (problem) return this.fail(problem);
    return this.store
      .update('bookings', booking.id, {
        status: 'CHECKED_IN',
        actualEntryAt: new Date().toISOString(),
      })
      .pipe(
        switchMap((updated) =>
          this.store
            .update('slots', booking.slotId, { availability: 'OCCUPIED' })
            .pipe(map(() => updated)),
        ),
      );
  }

  checkOut(id: string): Observable<Booking> {
    const booking = this.byId(id);
    if (!booking) return this.fail('Booking not found.');
    const problem = this.checkOutProblem(booking);
    if (problem) return this.fail(problem);
    const update = this.store.update('bookings', booking.id, {
      status: 'CHECKED_OUT',
      actualExitAt: new Date().toISOString(),
    });
    if (!this.slots.byId(booking.slotId)) return update;
    return update.pipe(
      switchMap((updated) =>
        this.store
          .update('slots', booking.slotId, { availability: 'AVAILABLE' })
          .pipe(map(() => updated)),
      ),
    );
  }

  private atMyLocation(booking: Booking): boolean {
    return this.locations.visible().some((l) => l.id === booking.locationId);
  }

  private fail(message: string): Observable<never> {
    return throwError(() => new Error(message));
  }
}
