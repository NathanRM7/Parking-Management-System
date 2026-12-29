import { Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { DataStore } from '../../../core/data/data-store';
import { ParkingLocation } from '../../../core/models';
import {
  LocationPayload,
  ParkingLocationService,
} from '../../../core/services/parking-location.service';
import { ParkingSlotService } from '../../../core/services/parking-slot.service';
import { PermissionService } from '../../../core/services/permission.service';
import { SubTenantService } from '../../../core/services/sub-tenant.service';
import { TenantService } from '../../../core/services/tenant.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeader } from '../../../shared/components/basics';
import {
  Column,
  DataTable,
  RowAction,
  RowActionEvent,
} from '../../../shared/components/data-table';
import { EntityForm, FieldConfig, FormValue } from '../../../shared/components/entity-form';
import { namedOptions, statusField } from '../../../shared/components/form-options';
import { Icon } from '../../../shared/components/icon';
import { Modal } from '../../../shared/components/modal';
import { ConfirmService } from '../../../shared/dialogs/confirm-dialog';
import { CanDirective } from '../../../shared/directives/can.directive';

@Component({
  selector: 'app-location-list',
  imports: [PageHeader, DataTable, Modal, EntityForm, Icon, CanDirective],
  template: `
    <app-page-header heading="Parking Locations" subtitle="Sites and their capacity">
      <button
        *appCan="['locations', 'add']"
        type="button"
        class="btn btn-primary"
        (click)="open(null)"
      >
        <app-icon name="plus" [size]="16" /> Add Location
      </button>
    </app-page-header>

    <app-data-table
      [rows]="service.visible()"
      [columns]="columns"
      [actions]="actions()"
      [loading]="store.loading()"
      [exportName]="permissions.can('locations', 'export') ? 'parking-locations' : ''"
      (action)="handle($event)"
    />

    @if (dialog(); as d) {
      <app-modal
        [heading]="d.readonly ? 'Location Details' : d.row ? 'Edit Location' : 'Add Location'"
        [wide]="true"
        (closed)="dialog.set(null)"
      >
        <app-entity-form
          [fields]="fields()"
          [value]="d.row ?? defaults()"
          [readonly]="d.readonly"
          (submitted)="save($event)"
          (cancelled)="dialog.set(null)"
        />
      </app-modal>
    }
  `,
})
export class LocationList {
  protected readonly service = inject(ParkingLocationService);
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(DataStore);
  private readonly auth = inject(AuthService);
  private readonly tenants = inject(TenantService);
  private readonly subTenants = inject(SubTenantService);
  private readonly slots = inject(ParkingSlotService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly dialog = signal<{ row: ParkingLocation | null; readonly: boolean } | null>(
    null,
  );

  /** Admins are tied to their own tenant. */
  private readonly ownTenant = computed(() =>
    this.auth.user()?.role === 'SUPER_ADMIN' ? null : (this.auth.user()?.tenantId ?? null),
  );

  protected readonly defaults = computed(() => ({
    status: 'ACTIVE',
    tenantId: this.ownTenant() ?? '',
    requiresApproval: false,
  }));

  protected readonly fields = computed<FieldConfig[]>(() => [
    {
      key: 'tenantId',
      label: 'Tenant',
      type: 'select',
      required: true,
      disabled: !!this.ownTenant(),
      resets: ['subTenantId'],
      options: () => namedOptions(this.tenants.tenants()),
    },
    {
      key: 'subTenantId',
      label: 'Sub-Tenant (optional)',
      type: 'select',
      options: (v) => namedOptions(this.subTenants.forTenant(String(v['tenantId']))),
      visible: (v) => this.subTenants.forTenant(String(v['tenantId'])).length > 0,
    },
    { key: 'name', label: 'Parking Location Name', type: 'text', required: true },
    {
      key: 'totalCapacity',
      label: 'Total Parking Capacity',
      type: 'number',
      required: true,
      min: 1,
      max: 1000,
    },
    { key: 'address', label: 'Address', type: 'textarea', required: true },
    { key: 'contactPerson', label: 'Contact Person', type: 'text', required: true },
    { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'phone', label: 'Phone Number', type: 'tel', required: true },
    statusField,
    {
      key: 'requiresApproval',
      label: 'Approve customer bookings',
      type: 'toggle',
      hint: 'Customer bookings wait as Pending until approved.',
    },
  ]);

  protected readonly columns: Column<ParkingLocation>[] = [
    { key: 'name', label: 'Location', value: (l) => l.name },
    { key: 'tenant', label: 'Tenant', value: (l) => this.tenants.nameOf(l.tenantId), filter: true },
    { key: 'sub', label: 'Sub-Tenant', value: (l) => this.subTenants.nameOf(l.subTenantId) },
    { key: 'person', label: 'Contact', value: (l) => l.contactPerson },
    { key: 'capacity', label: 'Capacity', value: (l) => l.totalCapacity },
    { key: 'slots', label: 'Slots', value: (l) => this.slots.forLocation(l.id).length },
    { key: 'status', label: 'Status', value: (l) => l.status, badge: true, filter: true },
  ];

  protected readonly actions = computed<RowAction<ParkingLocation>[]>(() => {
    const edit = this.permissions.can('locations', 'edit');
    const remove = this.permissions.can('locations', 'delete');
    return [
      { id: 'view', label: 'View', icon: 'eye' },
      { id: 'edit', label: 'Edit', icon: 'pencil', show: () => edit },
      { id: 'delete', label: 'Delete', icon: 'trash-2', danger: true, show: () => remove },
    ];
  });

  protected open(row: ParkingLocation | null, readonly = false): void {
    this.dialog.set({ row, readonly });
  }

  protected save(value: FormValue): void {
    const row = this.dialog()?.row;
    const payload = {
      ...value,
      subTenantId: value['subTenantId'] || null,
      totalCapacity: Math.floor(Number(value['totalCapacity'])),
    } as unknown as LocationPayload;
    const work = row ? this.service.update(row.id, payload) : this.service.create(payload);
    this.toast.run(work, row ? 'Location updated.' : 'Location added.', () =>
      this.dialog.set(null),
    );
  }

  protected async handle({ id, row }: RowActionEvent<ParkingLocation>): Promise<void> {
    if (id !== 'delete') {
      this.open(row, id === 'view');
      return;
    }
    const ok = await this.confirm.ask({
      title: 'Delete location',
      message: `Delete ${row.name} and all of its slots?`,
      confirmText: 'Delete',
      danger: true,
    });
    if (ok) this.toast.run(this.service.delete(row.id), 'Location deleted.');
  }
}
