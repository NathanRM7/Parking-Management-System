import { Component, computed, inject, signal } from '@angular/core';
import { DataStore } from '../../../core/data/data-store';
import { Booking } from '../../../core/models';
import { BookingService } from '../../../core/services/booking.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { ParkingSlotService } from '../../../core/services/parking-slot.service';
import { PermissionService } from '../../../core/services/permission.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDateTime, formatMoney } from '../../../core/utils';
import { PageHeader } from '../../../shared/components/basics';
import { BookingConfirmation } from '../../../shared/components/booking-confirmation';
import {
  Column,
  DataTable,
  RowAction,
  RowActionEvent,
} from '../../../shared/components/data-table';
import { Modal } from '../../../shared/components/modal';
import { ConfirmService } from '../../../shared/dialogs/confirm-dialog';

type View = 'upcoming' | 'past' | 'all';

const isUpcoming = (b: Booking): boolean =>
  b.status === 'CHECKED_IN' ||
  ((b.status === 'CONFIRMED' || b.status === 'PENDING') &&
    new Date(b.expectedExitAt).getTime() > Date.now());

@Component({
  selector: 'app-booking-history',
  imports: [PageHeader, DataTable, Modal, BookingConfirmation],
  templateUrl: './booking-history.html',
})
export class BookingHistory {
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(DataStore);
  private readonly bookings = inject(BookingService);
  private readonly locations = inject(ParkingLocationService);
  private readonly slots = inject(ParkingSlotService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly views: { id: View; label: string }[] = [
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'past', label: 'History' },
    { id: 'all', label: 'All' },
  ];
  protected readonly view = signal<View>('upcoming');
  protected readonly viewingId = signal<string | null>(null);
  protected readonly viewing = computed(() =>
    this.bookings.visible().find((b) => b.id === this.viewingId()),
  );
  protected readonly rows = computed(() => {
    const view = this.view();
    return this.bookings
      .visible()
      .filter((b) => view === 'all' || isUpcoming(b) === (view === 'upcoming'));
  });

  protected readonly columns: Column<Booking>[] = [
    { key: 'id', label: 'Booking ID', value: (b) => b.id },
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
    {
      key: 'amount',
      label: 'Amount',
      value: (b) => formatMoney(b.amount),
      sortBy: (b) => b.amount,
    },
    { key: 'status', label: 'Status', value: (b) => b.status, badge: true, filter: true },
  ];

  protected readonly actions = computed<RowAction<Booking>[]>(() => {
    const cancel = this.permissions.can('booking-history', 'delete');
    return [
      { id: 'view', label: 'View QR code', icon: 'qr-code' },
      {
        id: 'cancel',
        label: 'Cancel booking',
        icon: 'ban',
        danger: true,
        show: (b) => cancel && this.bookings.canBeCancelled(b) && isUpcoming(b),
      },
    ];
  });

  protected async handle({ id, row }: RowActionEvent<Booking>): Promise<void> {
    if (id === 'view') {
      this.viewingId.set(row.id);
      return;
    }
    const ok = await this.confirm.ask({
      title: 'Cancel booking',
      message: `Cancel booking ${row.id}?`,
      confirmText: 'Cancel booking',
      danger: true,
    });
    if (ok) this.toast.run(this.bookings.cancel(row.id), 'Booking cancelled.');
  }
}
