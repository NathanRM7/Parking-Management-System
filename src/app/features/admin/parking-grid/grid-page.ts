import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GridSlot } from '../../../core/models';
import { BookingService } from '../../../core/services/booking.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { PermissionService } from '../../../core/services/permission.service';
import { EmptyState, PageHeader, StatusBadge } from '../../../shared/components/basics';
import { Dropdown } from '../../../shared/components/dropdown';
import { namedOptions } from '../../../shared/components/form-options';
import { Modal } from '../../../shared/components/modal';
import { ParkingGrid } from '../../../shared/components/parking-grid';
import { DateTimePipe, LabelPipe } from '../../../shared/pipes/format.pipes';

@Component({
  selector: 'app-grid-page',
  imports: [
    PageHeader,
    Dropdown,
    ParkingGrid,
    Modal,
    StatusBadge,
    EmptyState,
    LabelPipe,
    DateTimePipe,
    RouterLink,
  ],
  template: `
    <app-page-header heading="Parking Grid" subtitle="Live view. Click a slot for details.">
      <app-dropdown
        label="Parking location"
        [options]="options()"
        [value]="locationId()"
        (selected)="locationId.set($event)"
      />
      <app-dropdown
        label="Vehicle type"
        placeholder="Bike and Car"
        [options]="types"
        [value]="type()"
        (selected)="type.set($event)"
      />
    </app-page-header>

    @if (locationId()) {
      <div class="card card-body">
        <app-parking-grid [slots]="slots()" (slotClick)="selectedId.set($event.slot.id)" />
      </div>
    } @else {
      <app-empty-state message="No parking locations are assigned to you." icon="map-pin" />
    }

    @if (selected(); as item) {
      <app-modal [heading]="'Slot ' + item.slot.slotNumber" (closed)="selectedId.set(null)">
        <dl class="details">
          <dt>Location</dt>
          <dd>{{ locations.nameOf(item.slot.locationId) }}</dd>
          <dt>Vehicle type</dt>
          <dd>{{ item.slot.type | label }}</dd>
          <dt>Floor / Section</dt>
          <dd>{{ item.slot.floor || '—' }}</dd>
          <dt>Current status</dt>
          <dd><app-status-badge [value]="item.status" /></dd>
          @if (item.booking; as booking) {
            <dt>Booking</dt>
            <dd>{{ booking.id }} <app-status-badge [value]="booking.status" /></dd>
            <dt>Customer</dt>
            <dd>{{ booking.customerName }} · {{ booking.vehicleNumber }}</dd>
            <dt>From</dt>
            <dd>{{ booking.entryAt | dateTime }}</dd>
            <dt>Until</dt>
            <dd>{{ booking.expectedExitAt | dateTime }}</dd>
          }
        </dl>
        <div class="form-actions">
          <button type="button" class="btn btn-light" (click)="selectedId.set(null)">Close</button>
          @if (permissions.can('parking-slots')) {
            <a class="btn btn-outline-primary" routerLink="/admin/slots">Manage slots</a>
          }
          @if (item.status === 'AVAILABLE' && permissions.can('bookings', 'add')) {
            <a
              class="btn btn-primary"
              routerLink="/admin/bookings/new"
              [queryParams]="{
                location: item.slot.locationId,
                type: item.slot.type,
                slot: item.slot.id,
              }"
              >Book this slot</a
            >
          }
        </div>
      </app-modal>
    }
  `,
})
export class GridPage {
  protected readonly locations = inject(ParkingLocationService);
  protected readonly permissions = inject(PermissionService);
  private readonly bookings = inject(BookingService);

  protected readonly types = [
    { value: 'BIKE', label: 'Bike only' },
    { value: 'CAR', label: 'Car only' },
  ];
  protected readonly options = computed(() => namedOptions(this.locations.visible()));
  protected readonly locationId = linkedSignal(() => this.locations.visible()[0]?.id ?? '');
  protected readonly type = signal('');
  protected readonly selectedId = signal<string | null>(null);

  private readonly all = computed(() => this.bookings.grid(this.locationId()));
  protected readonly slots = computed(() =>
    this.all().filter((g) => !this.type() || g.slot.type === this.type()),
  );
  protected readonly selected = computed<GridSlot | undefined>(() =>
    this.all().find((g) => g.slot.id === this.selectedId()),
  );
}
