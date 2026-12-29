import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VehicleType } from '../../../core/models';
import { BookingService } from '../../../core/services/booking.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { PermissionService } from '../../../core/services/permission.service';
import { PricingService } from '../../../core/services/pricing.service';
import { EmptyState, PageHeader } from '../../../shared/components/basics';
import { Icon } from '../../../shared/components/icon';
import { ParkingGrid } from '../../../shared/components/parking-grid';
import { MoneyPipe } from '../../../shared/pipes/format.pipes';

@Component({
  selector: 'app-parking-search',
  imports: [PageHeader, ParkingGrid, EmptyState, Icon, RouterLink, MoneyPipe],
  templateUrl: './parking-search.html',
  styleUrl: './parking-search.scss',
})
export class ParkingSearch {
  protected readonly permissions = inject(PermissionService);
  protected readonly pricing = inject(PricingService);
  private readonly locations = inject(ParkingLocationService);
  private readonly bookings = inject(BookingService);

  protected readonly filters: { value: VehicleType | ''; label: string }[] = [
    { value: '', label: 'All' },
    { value: 'BIKE', label: 'Bike' },
    { value: 'CAR', label: 'Car' },
  ];
  protected readonly term = signal('');
  protected readonly filter = signal<VehicleType | ''>('');
  protected readonly freeOnly = signal(false);

  protected readonly cards = computed(() => {
    const term = this.term().trim().toLowerCase();
    return this.locations
      .bookable()
      .filter((l) => `${l.name} ${l.address}`.toLowerCase().includes(term))
      .map((location) => {
        const free = this.bookings.grid(location.id).filter((g) => g.status === 'AVAILABLE');
        return {
          location,
          bikes: free.filter((g) => g.slot.type === 'BIKE').length,
          cars: free.filter((g) => g.slot.type === 'CAR').length,
        };
      });
  });
  protected readonly locationId = linkedSignal<string>(() => this.cards()[0]?.location.id ?? '');
  protected readonly slots = computed(() =>
    this.bookings
      .grid(this.locationId())
      .filter(
        (g) =>
          (!this.filter() || g.slot.type === this.filter()) &&
          (!this.freeOnly() || g.status === 'AVAILABLE'),
      ),
  );
}
