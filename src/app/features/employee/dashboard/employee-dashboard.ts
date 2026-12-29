import { Component, computed, inject } from '@angular/core';
import { DataStore } from '../../../core/data/data-store';
import { Booking } from '../../../core/models';
import { BookingService } from '../../../core/services/booking.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { ParkingSlotService } from '../../../core/services/parking-slot.service';
import { formatDateTime, localDate } from '../../../core/utils';
import { PageHeader, StatCard } from '../../../shared/components/basics';
import { Column, DataTable } from '../../../shared/components/data-table';

@Component({
  selector: 'app-employee-dashboard',
  imports: [PageHeader, StatCard, DataTable],
  templateUrl: './employee-dashboard.html',
})
export class EmployeeDashboard {
  protected readonly store = inject(DataStore);
  private readonly bookings = inject(BookingService);
  private readonly slots = inject(ParkingSlotService);
  private readonly locations = inject(ParkingLocationService);

  protected readonly locationNames = computed(
    () =>
      this.locations
        .visible()
        .map((l) => l.name)
        .join(', ') || 'none assigned',
  );
  protected readonly todays = computed(() =>
    this.bookings
      .visible()
      .filter((b) => this.bookings.isToday(b) && b.status !== 'CANCELLED')
      .reverse(),
  );
  protected readonly inside = computed(
    () => this.bookings.visible().filter((b) => b.status === 'CHECKED_IN').length,
  );
  protected readonly checkedOut = computed(
    () =>
      this.bookings
        .visible()
        .filter((b) => b.actualExitAt && localDate(b.actualExitAt) === localDate()).length,
  );
  protected readonly available = computed(
    () => this.slots.visible().filter((s) => this.bookings.slotStatus(s) === 'AVAILABLE').length,
  );
  protected readonly pending = computed(
    () =>
      this.todays().filter(
        (b) => b.status === 'CONFIRMED' && new Date(b.expectedExitAt).getTime() > Date.now(),
      ).length,
  );

  protected readonly columns: Column<Booking>[] = [
    { key: 'id', label: 'Booking ID', value: (b) => b.id },
    { key: 'customer', label: 'Customer', value: (b) => b.customerName },
    { key: 'vehicle', label: 'Vehicle', value: (b) => b.vehicleNumber },
    { key: 'slot', label: 'Slot', value: (b) => this.slots.numberOf(b.slotId) },
    {
      key: 'entry',
      label: 'Entry',
      value: (b) => formatDateTime(b.entryAt),
      sortBy: (b) => b.entryAt,
    },
    { key: 'status', label: 'Status', value: (b) => b.status, badge: true, filter: true },
  ];
}
