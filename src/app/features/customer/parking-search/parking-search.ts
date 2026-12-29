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
  template: `
    <app-page-header heading="Find Parking" subtitle="Locations available to your account">
      <input
        type="search"
        class="form-control"
        placeholder="Search locations…"
        aria-label="Search locations"
        (input)="term.set($any($event.target).value)"
      />
    </app-page-header>

    <div class="location-grid">
      @for (item of cards(); track item.location.id) {
        <button
          type="button"
          class="card card-body location-card"
          [class.selected]="item.location.id === locationId()"
          (click)="locationId.set(item.location.id)"
        >
          <strong>{{ item.location.name }}</strong>
          <span class="text-muted small">{{ item.location.address }}</span>
          <span
            ><app-icon name="bike" [size]="16" /> {{ item.bikes }} bike free ·
            <app-icon name="car" [size]="16" /> {{ item.cars }} car free</span
          >
        </button>
      } @empty {
        <app-empty-state message="No parking locations found." icon="map-pin" />
      }
    </div>

    @if (locationId()) {
      <div class="card card-body mt-3">
        <div class="d-flex flex-wrap gap-2 mb-3 align-items-center">
          <div class="btn-group" role="group" aria-label="Filter by vehicle type">
            @for (item of filters; track item.value) {
              <button
                type="button"
                class="btn btn-sm"
                [class]="filter() === item.value ? 'btn-primary' : 'btn-outline-primary'"
                (click)="filter.set(item.value)"
              >
                {{ item.label }}
              </button>
            }
          </div>
          <label class="form-check mb-0">
            <input
              type="checkbox"
              class="form-check-input"
              (change)="freeOnly.set($any($event.target).checked)"
            />
            Available only
          </label>
          @if (permissions.can('booking', 'add')) {
            <a
              class="btn btn-primary ms-auto"
              routerLink="/customer/book"
              [queryParams]="{ location: locationId(), type: filter() || null }"
            >
              Book at this location
            </a>
          }
        </div>
        <app-parking-grid [slots]="slots()" />
      </div>
    }

    <p class="text-muted mt-3">
      Rates:
      @for (slab of pricing.activeSlabs(); track slab.id) {
        <span class="me-3">{{ slab.durationHours }} h {{ slab.amount | money }}</span>
      }
    </p>
  `,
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
