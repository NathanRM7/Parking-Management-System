import { Component, computed, inject, input, signal } from '@angular/core';
import { DataStore } from '../../../core/data/data-store';
import { Booking } from '../../../core/models';
import { BookingService } from '../../../core/services/booking.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { ParkingSlotService } from '../../../core/services/parking-slot.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDateTime } from '../../../core/utils';
import { Column, DataTable, RowAction } from '../../../shared/components/data-table';
import { Modal } from '../../../shared/components/modal';
import { BookingVerification } from './booking-verification';

/** Work list for the gate: arrivals waiting to check in, or vehicles to check out. */
@Component({
  selector: 'app-gate-queue',
  imports: [DataTable, Modal, BookingVerification],
  template: `
    <form class="card card-body mb-3" (submit)="$event.preventDefault(); find(manual.value)">
      <label class="form-label" for="gate-id">Find by Booking ID</label>
      <div class="input-group dropdown-narrow">
        <input #manual id="gate-id" class="form-control" autocomplete="off" />
        <button type="submit" class="btn btn-outline-primary">Find</button>
      </div>
    </form>

    <app-data-table
      [rows]="rows()"
      [columns]="columns"
      [actions]="actions()"
      [loading]="store.loading()"
      [emptyMessage]="mode() === 'in' ? 'No pending check-ins today.' : 'No vehicles are inside.'"
      (action)="openId.set($event.row.id)"
    />

    @if (openId(); as id) {
      <app-modal heading="Verify Booking" (closed)="openId.set(null)">
        <app-booking-verification [bookingId]="id" />
      </app-modal>
    }
  `,
})
export class GateQueue {
  readonly mode = input.required<'in' | 'out'>();

  protected readonly store = inject(DataStore);
  private readonly bookings = inject(BookingService);
  private readonly locations = inject(ParkingLocationService);
  private readonly slots = inject(ParkingSlotService);
  private readonly toast = inject(ToastService);
  protected readonly openId = signal<string | null>(null);

  protected readonly rows = computed(() =>
    this.bookings
      .visible()
      .filter((b) =>
        this.mode() === 'out'
          ? b.status === 'CHECKED_IN'
          : b.status === 'CONFIRMED' &&
            this.bookings.isToday(b) &&
            new Date(b.expectedExitAt).getTime() > Date.now(),
      )
      .reverse(),
  );

  protected readonly columns: Column<Booking>[] = [
    { key: 'id', label: 'Booking ID', value: (b) => b.id },
    { key: 'customer', label: 'Customer', value: (b) => b.customerName },
    { key: 'vehicle', label: 'Vehicle', value: (b) => b.vehicleNumber },
    {
      key: 'location',
      label: 'Location',
      value: (b) => this.locations.nameOf(b.locationId),
      filter: true,
    },
    { key: 'slot', label: 'Slot', value: (b) => this.slots.numberOf(b.slotId) },
    {
      key: 'entry',
      label: 'Entry',
      value: (b) => formatDateTime(b.entryAt),
      sortBy: (b) => b.entryAt,
    },
    {
      key: 'exit',
      label: 'Expected Exit',
      value: (b) => formatDateTime(b.expectedExitAt),
      sortBy: (b) => b.expectedExitAt,
    },
  ];

  protected readonly actions = computed<RowAction<Booking>[]>(() => [
    this.mode() === 'in'
      ? { id: 'open', label: 'Check in', icon: 'log-in' }
      : { id: 'open', label: 'Check out', icon: 'log-out' },
  ]);

  protected find(text: string): void {
    const booking = this.bookings.byId(text);
    if (booking) this.openId.set(booking.id);
    else this.toast.error('No booking found with that ID.');
  }
}
