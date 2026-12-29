import { Component, computed, inject } from '@angular/core';
import { BookingService } from '../../../core/services/booking.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { ParkingSlotService } from '../../../core/services/parking-slot.service';
import { localDate, titleCase } from '../../../core/utils';
import { PageHeader, StatCard } from '../../../shared/components/basics';
import { BarList, ChartPoint, ColumnChart } from '../../../shared/components/charts';
import { SLOT_STATUSES } from '../../../shared/components/parking-grid';

@Component({
  selector: 'app-admin-dashboard',
  imports: [PageHeader, StatCard, BarList, ColumnChart],
  template: `
    <app-page-header heading="Dashboard" subtitle="Live parking operations" />
    <div class="stat-grid">
      <app-stat-card
        label="Total Parking Slots"
        icon="square-parking"
        [value]="statuses().length"
      />
      <app-stat-card label="Available Slots" icon="check" [value]="count('AVAILABLE')" />
      <app-stat-card label="Occupied Slots" icon="car" [value]="count('OCCUPIED')" />
      <app-stat-card label="Reserved Slots" icon="clock" [value]="count('RESERVED')" />
      <app-stat-card label="Maintenance Slots" icon="wrench" [value]="count('MAINTENANCE')" />
      <app-stat-card
        label="Total Bookings"
        icon="calendar-check"
        [value]="bookings.visible().length"
      />
      <app-stat-card label="Today's Bookings" icon="calendar-plus" [value]="today()" />
      <app-stat-card
        label="Active Locations"
        icon="map-pin"
        [value]="locations.bookable().length"
      />
    </div>
    <div class="chart-grid">
      <app-bar-list heading="Slot status right now" [points]="statusPoints()" />
      <app-column-chart heading="Bookings by entry date (last 7 days)" [points]="daily()" />
    </div>
  `,
})
export class AdminDashboard {
  protected readonly bookings = inject(BookingService);
  protected readonly locations = inject(ParkingLocationService);
  private readonly slots = inject(ParkingSlotService);

  protected readonly statuses = computed(() =>
    this.slots.visible().map((s) => this.bookings.slotStatus(s)),
  );
  protected readonly today = computed(
    () => this.bookings.visible().filter((b) => this.bookings.isToday(b)).length,
  );
  protected readonly statusPoints = computed<ChartPoint[]>(() =>
    SLOT_STATUSES.map((s) => ({
      label: titleCase(s.status),
      value: this.count(s.status),
      color: s.color,
    })),
  );
  protected readonly daily = computed<ChartPoint[]>(() =>
    Array.from({ length: 7 }, (_, i) => {
      const day = new Date();
      day.setDate(day.getDate() - (6 - i));
      const key = localDate(day);
      return {
        label: day.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        value: this.bookings
          .visible()
          .filter((b) => b.status !== 'CANCELLED' && localDate(b.entryAt) === key).length,
      };
    }),
  );

  protected count(status: string): number {
    return this.statuses().filter((s) => s === status).length;
  }
}
