import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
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
import { Icon } from '../../../shared/components/icon';
import { Modal } from '../../../shared/components/modal';
import { ConfirmService } from '../../../shared/dialogs/confirm-dialog';
import { CanDirective } from '../../../shared/directives/can.directive';

@Component({
  selector: 'app-booking-list',
  imports: [PageHeader, DataTable, Modal, BookingConfirmation, Icon, CanDirective, RouterLink],
  template: `
    <app-page-header heading="Bookings" subtitle="All bookings at your locations">
      <a *appCan="['bookings', 'add']" class="btn btn-primary" routerLink="/admin/bookings/new">
        <app-icon name="plus" [size]="16" /> New Booking
      </a>
    </app-page-header>

    <app-data-table
      [rows]="service.visible()"
      [columns]="columns"
      [actions]="actions()"
      [loading]="store.loading()"
      [exportName]="permissions.can('bookings', 'export') ? 'bookings' : ''"
      (action)="handle($event)"
    />

    @if (viewing(); as booking) {
      <app-modal heading="Booking Details" [wide]="true" (closed)="viewingId.set(null)">
        <app-booking-confirmation [booking]="booking" />
      </app-modal>
    }
  `,
})
export class BookingList {
  protected readonly service = inject(BookingService);
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(DataStore);
  private readonly locations = inject(ParkingLocationService);
  private readonly slots = inject(ParkingSlotService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly viewingId = signal<string | null>(null);
  protected readonly viewing = computed(() =>
    this.service.visible().find((b) => b.id === this.viewingId()),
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
    {
      key: 'amount',
      label: 'Amount',
      value: (b) => formatMoney(b.amount),
      sortBy: (b) => b.amount,
    },
    { key: 'status', label: 'Status', value: (b) => b.status, badge: true, filter: true },
  ];

  protected readonly actions = computed<RowAction<Booking>[]>(() => {
    const approve = this.permissions.can('bookings', 'approve');
    const edit = this.permissions.can('bookings', 'edit');
    const remove = this.permissions.can('bookings', 'delete');
    return [
      { id: 'view', label: 'View QR and details', icon: 'qr-code' },
      {
        id: 'approve',
        label: 'Approve',
        icon: 'circle-check',
        show: (b) => approve && b.status === 'PENDING',
      },
      {
        id: 'cancel',
        label: 'Cancel booking',
        icon: 'ban',
        show: (b) => edit && this.service.canBeCancelled(b),
      },
      {
        id: 'delete',
        label: 'Delete',
        icon: 'trash-2',
        danger: true,
        show: (b) => remove && b.status !== 'CHECKED_IN',
      },
    ];
  });

  protected async handle({ id, row }: RowActionEvent<Booking>): Promise<void> {
    if (id === 'view') {
      this.viewingId.set(row.id);
    } else if (id === 'approve') {
      this.toast.run(this.service.approve(row.id), `Booking ${row.id} approved.`);
    } else {
      const deleting = id === 'delete';
      const ok = await this.confirm.ask({
        title: deleting ? 'Delete booking' : 'Cancel booking',
        message: `${deleting ? 'Permanently delete' : 'Cancel'} booking ${row.id}?`,
        confirmText: deleting ? 'Delete' : 'Cancel booking',
        danger: true,
      });
      if (!ok) return;
      if (deleting) this.toast.run(this.service.delete(row.id), 'Booking deleted.');
      else this.toast.run(this.service.cancel(row.id), 'Booking cancelled.');
    }
  }
}
