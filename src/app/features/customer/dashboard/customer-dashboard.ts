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
  templateUrl: './customer-dashboard.html',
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
