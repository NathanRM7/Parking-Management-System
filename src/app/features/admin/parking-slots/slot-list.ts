import { Component, computed, inject, signal } from '@angular/core';
import { DataStore } from '../../../core/data/data-store';
import { ParkingSlot, SlotAvailability } from '../../../core/models';
import { BookingService } from '../../../core/services/booking.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { ParkingSlotService, SlotPayload } from '../../../core/services/parking-slot.service';
import { PermissionService } from '../../../core/services/permission.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeader } from '../../../shared/components/basics';
import {
  Column,
  DataTable,
  RowAction,
  RowActionEvent,
} from '../../../shared/components/data-table';
import { EntityForm, FieldConfig, FormValue } from '../../../shared/components/entity-form';
import { enumOptions, namedOptions, statusField } from '../../../shared/components/form-options';
import { Icon } from '../../../shared/components/icon';
import { Modal } from '../../../shared/components/modal';
import { ConfirmService } from '../../../shared/dialogs/confirm-dialog';
import { CanDirective } from '../../../shared/directives/can.directive';

@Component({
  selector: 'app-slot-list',
  imports: [PageHeader, DataTable, Modal, EntityForm, Icon, CanDirective],
  template: `
    <app-page-header heading="Parking Slots" subtitle="Slot types, floors and availability">
      <button
        *appCan="['parking-slots', 'edit']"
        type="button"
        class="btn btn-outline-primary"
        (click)="configuring.set(true)"
      >
        <app-icon name="settings-2" [size]="16" /> Configure Totals
      </button>
      <button
        *appCan="['parking-slots', 'add']"
        type="button"
        class="btn btn-primary"
        (click)="dialog.set({ row: null })"
      >
        <app-icon name="plus" [size]="16" /> Add Slot
      </button>
    </app-page-header>

    <app-data-table
      [rows]="service.visible()"
      [columns]="columns"
      [actions]="actions()"
      [loading]="store.loading()"
      [exportName]="permissions.can('parking-slots', 'export') ? 'parking-slots' : ''"
      (action)="handle($event)"
    />

    @if (dialog(); as d) {
      <app-modal [heading]="d.row ? 'Edit Slot' : 'Add Slot'" (closed)="dialog.set(null)">
        <app-entity-form
          [fields]="fields()"
          [value]="d.row ?? defaults"
          (submitted)="save($event)"
          (cancelled)="dialog.set(null)"
        />
      </app-modal>
    }
    @if (configuring()) {
      <app-modal heading="Configure Slot Totals" (closed)="configuring.set(false)">
        <p class="text-muted">
          Slots are added or removed until the location has exactly these numbers.
        </p>
        <app-entity-form
          [fields]="configFields"
          submitLabel="Apply"
          (submitted)="configure($event)"
          (cancelled)="configuring.set(false)"
        />
      </app-modal>
    }
  `,
})
export class SlotList {
  protected readonly service = inject(ParkingSlotService);
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(DataStore);
  private readonly locations = inject(ParkingLocationService);
  private readonly bookings = inject(BookingService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly dialog = signal<{ row: ParkingSlot | null } | null>(null);
  protected readonly configuring = signal(false);
  protected readonly defaults = { type: 'CAR', status: 'ACTIVE', availability: 'AVAILABLE' };

  private readonly locationField: FieldConfig = {
    key: 'locationId',
    label: 'Parking Location',
    type: 'select',
    required: true,
    full: true,
    options: () => namedOptions(this.locations.visible()),
  };

  protected readonly configFields: FieldConfig[] = [
    this.locationField,
    { key: 'bike', label: 'Bike Slots', type: 'number', required: true, min: 0, max: 500 },
    { key: 'car', label: 'Car Slots', type: 'number', required: true, min: 0, max: 500 },
    { key: 'floor', label: 'Floor / Section for new slots', type: 'text', full: true },
  ];

  protected readonly fields = computed<FieldConfig[]>(() => {
    // OCCUPIED is set by check-in; it is only listed when the slot already has it.
    const choices: SlotAvailability[] = ['AVAILABLE', 'RESERVED', 'MAINTENANCE'];
    if (this.dialog()?.row?.availability === 'OCCUPIED') choices.push('OCCUPIED');
    return [
      this.locationField,
      { key: 'slotNumber', label: 'Slot Number', type: 'text', required: true },
      {
        key: 'type',
        label: 'Slot Type',
        type: 'select',
        required: true,
        options: () => enumOptions(['BIKE', 'CAR']),
      },
      { key: 'floor', label: 'Floor / Section (optional)', type: 'text' },
      statusField,
      {
        key: 'availability',
        label: 'Availability',
        type: 'select',
        required: true,
        options: () => enumOptions(choices),
      },
    ];
  });

  protected readonly columns: Column<ParkingSlot>[] = [
    { key: 'number', label: 'Slot', value: (s) => s.slotNumber },
    {
      key: 'location',
      label: 'Location',
      value: (s) => this.locations.nameOf(s.locationId),
      filter: true,
    },
    {
      key: 'type',
      label: 'Type',
      value: (s) => (s.type === 'BIKE' ? 'Bike' : 'Car'),
      filter: true,
    },
    { key: 'floor', label: 'Floor / Section', value: (s) => s.floor || '—' },
    { key: 'status', label: 'Status', value: (s) => s.status, badge: true, filter: true },
    {
      key: 'now',
      label: 'Right Now',
      value: (s) => this.bookings.slotStatus(s),
      badge: true,
      filter: true,
    },
  ];

  protected readonly actions = computed<RowAction<ParkingSlot>[]>(() => {
    const edit = this.permissions.can('parking-slots', 'edit');
    const remove = this.permissions.can('parking-slots', 'delete');
    return [
      { id: 'edit', label: 'Edit', icon: 'pencil', show: () => edit },
      { id: 'toggle', label: 'Activate / Deactivate', icon: 'power', show: () => edit },
      { id: 'delete', label: 'Delete', icon: 'trash-2', danger: true, show: () => remove },
    ];
  });

  protected save(value: FormValue): void {
    const row = this.dialog()?.row;
    const payload = {
      ...value,
      slotNumber: String(value['slotNumber']).toUpperCase(),
    } as unknown as SlotPayload;
    const work = row ? this.service.update(row.id, payload) : this.service.create(payload);
    this.toast.run(work, row ? 'Slot updated.' : 'Slot added.', () => this.dialog.set(null));
  }

  protected configure(value: FormValue): void {
    this.toast.run(
      this.service.configure(
        String(value['locationId']),
        { BIKE: Math.floor(Number(value['bike'])), CAR: Math.floor(Number(value['car'])) },
        String(value['floor']),
      ),
      'Slot configuration applied.',
      () => this.configuring.set(false),
    );
  }

  protected async handle({ id, row }: RowActionEvent<ParkingSlot>): Promise<void> {
    if (id === 'edit') {
      this.dialog.set({ row });
    } else if (id === 'toggle') {
      const { id: slotId, ...payload } = row;
      const status = row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      this.toast.run(
        this.service.update(slotId, { ...payload, status }),
        `Slot ${row.slotNumber} ${status === 'ACTIVE' ? 'activated' : 'deactivated'}.`,
      );
    } else if (id === 'delete') {
      const ok = await this.confirm.ask({
        title: 'Delete slot',
        message: `Delete slot ${row.slotNumber}?`,
        confirmText: 'Delete',
        danger: true,
      });
      if (ok) this.toast.run(this.service.delete(row.id), 'Slot deleted.');
    }
  }
}
