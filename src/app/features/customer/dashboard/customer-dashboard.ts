import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { BookingService } from '../../../core/services/booking.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { ParkingSlotService } from '../../../core/services/parking-slot.service';
import { PermissionService } from '../../../core/services/permission.service';
import { EmptyState, PageHeader, StatCard, StatusBadge } from '../../../shared/components/basics';
import { DateTimePipe, MoneyPipe } from '../../../shared/pipes/format.pipes';

@Component({
  selector: 'app-customer-dashboard',
  imports: [PageHeader, StatCard, StatusBadge, EmptyState, RouterLink, DateTimePipe, MoneyPipe],
  template: `
    <app-page-header
      [heading]="'Welcome, ' + (auth.user()?.name ?? '')"
      subtitle="Your parking at a glance"
    >
      @if (permissions.can('booking', 'add')) {
        <a class="btn btn-primary" routerLink="/customer/book">Book a slot</a>
      }
    </app-page-header>
    <div class="stat-grid">
      <app-stat-card label="Upcoming Bookings" icon="calendar-check" [value]="upcoming().length" />
      <app-stat-card label="Total Bookings" icon="history" [value]="bookings.visible().length" />
      <app-stat-card
        label="Parking Locations"
        icon="map-pin"
        [value]="locations.bookable().length"
      />
      <app-stat-card label="Slots Free Now" icon="square-parking" [value]="free()" />
    </div>
    <h2 class="section-title">Upcoming bookings</h2>
    <div class="list-group">
      @for (b of upcoming(); track b.id) {
        <div class="list-group-item d-flex flex-wrap gap-2 align-items-center">
          <div class="me-auto">
            <strong>{{ locations.nameOf(b.locationId) }}</strong> · Slot
            {{ slots.numberOf(b.slotId) }}
            <div class="text-muted small">
              {{ b.id }} · {{ b.entryAt | dateTime }} – {{ b.expectedExitAt | dateTime }}
            </div>
          </div>
          <span>{{ b.amount | money }}</span>
          <app-status-badge [value]="b.status" />
        </div>
      } @empty {
        <app-empty-state message="No upcoming bookings." icon="calendar-check" />
      }
    </div>
  `,
})
export class CustomerDashboard {
  protected readonly auth = inject(AuthService);
  protected readonly bookings = inject(BookingService);
  protected readonly locations = inject(ParkingLocationService);
  protected readonly slots = inject(ParkingSlotService);
  protected readonly permissions = inject(PermissionService);

  protected readonly upcoming = computed(() =>
    this.bookings
      .visible()
      .filter(
        (b) =>
          b.status === 'CHECKED_IN' ||
          ((b.status === 'CONFIRMED' || b.status === 'PENDING') &&
            new Date(b.expectedExitAt).getTime() > Date.now()),
      )
      .reverse(),
  );
  protected readonly free = computed(() => {
    const open = new Set(this.locations.bookable().map((l) => l.id));
    return this.slots
      .visible()
      .filter((s) => open.has(s.locationId) && this.bookings.slotStatus(s) === 'AVAILABLE').length;
  });
}
