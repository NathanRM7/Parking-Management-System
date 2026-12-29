import { Component, computed, inject, signal } from '@angular/core';
import { Tenant } from '../../../core/models';
import { DataStore } from '../../../core/data/data-store';
import { PermissionService } from '../../../core/services/permission.service';
import { TenantService } from '../../../core/services/tenant.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeader } from '../../../shared/components/basics';
import {
  Column,
  DataTable,
  RowAction,
  RowActionEvent,
} from '../../../shared/components/data-table';
import { Icon } from '../../../shared/components/icon';
import { ConfirmService } from '../../../shared/dialogs/confirm-dialog';
import { CanDirective } from '../../../shared/directives/can.directive';
import { TenantFormModal } from './tenant-form-modal';

@Component({
  selector: 'app-tenant-list',
  imports: [PageHeader, DataTable, TenantFormModal, Icon, CanDirective],
  template: `
    <app-page-header heading="Tenants" subtitle="Organisations that own parking locations">
      <button
        *appCan="['tenants', 'add']"
        type="button"
        class="btn btn-primary"
        (click)="open(null)"
      >
        <app-icon name="plus" [size]="16" /> Add Tenant
      </button>
    </app-page-header>

    <app-data-table
      [rows]="service.tenants()"
      [columns]="columns"
      [actions]="actions()"
      [loading]="store.loading()"
      [exportName]="permissions.can('tenants', 'export') ? 'tenants' : ''"
      (action)="handle($event)"
    />

    @if (dialog(); as d) {
      <app-tenant-form-modal
        [tenant]="d.row"
        [readonly]="d.readonly"
        (saved)="dialog.set(null)"
        (closed)="dialog.set(null)"
      />
    }
  `,
})
export class TenantList {
  protected readonly service = inject(TenantService);
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(DataStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly dialog = signal<{ row: Tenant | null; readonly: boolean } | null>(null);

  protected readonly columns: Column<Tenant>[] = [
    { key: 'name', label: 'Tenant', value: (t) => t.name },
    { key: 'code', label: 'Code', value: (t) => t.code },
    { key: 'person', label: 'Contact Person', value: (t) => t.contactPerson },
    { key: 'email', label: 'Email', value: (t) => t.email },
    { key: 'phone', label: 'Contact Number', value: (t) => t.contactNumber },
    { key: 'status', label: 'Status', value: (t) => t.status, badge: true, filter: true },
  ];

  protected readonly actions = computed<RowAction<Tenant>[]>(() => {
    const can = (a: 'edit' | 'delete') => this.permissions.can('tenants', a);
    return [
      { id: 'view', label: 'View', icon: 'eye' },
      { id: 'edit', label: 'Edit', icon: 'pencil', show: () => can('edit') },
      { id: 'toggle', label: 'Activate / Deactivate', icon: 'power', show: () => can('edit') },
      { id: 'delete', label: 'Delete', icon: 'trash-2', danger: true, show: () => can('delete') },
    ];
  });

  protected open(row: Tenant | null, readonly = false): void {
    this.dialog.set({ row, readonly });
  }

  protected async handle({ id, row }: RowActionEvent<Tenant>): Promise<void> {
    if (id === 'view' || id === 'edit') {
      this.open(row, id === 'view');
    } else if (id === 'toggle') {
      const next = row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const ok =
        next === 'ACTIVE' ||
        (await this.confirm.ask({
          title: 'Deactivate tenant',
          message: `${row.name}'s parking locations will stop accepting bookings.`,
          confirmText: 'Deactivate',
          danger: true,
        }));
      if (ok) {
        this.toast.run(
          this.service.setStatus(row.id, next),
          `Tenant ${next === 'ACTIVE' ? 'activated' : 'deactivated'}.`,
        );
      }
    } else if (id === 'delete') {
      const ok = await this.confirm.ask({
        title: 'Delete tenant',
        message: `Delete ${row.name}? This cannot be undone.`,
        confirmText: 'Delete',
        danger: true,
      });
      if (ok) this.toast.run(this.service.delete(row.id), 'Tenant deleted.');
    }
  }
}
