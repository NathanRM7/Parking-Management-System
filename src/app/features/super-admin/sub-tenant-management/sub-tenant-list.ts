import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { DataStore } from '../../../core/data/data-store';
import { SubTenant, Tenant } from '../../../core/models';
import { PermissionService } from '../../../core/services/permission.service';
import { SubTenantPayload, SubTenantService } from '../../../core/services/sub-tenant.service';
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
import { TenantFormModal } from '../tenant-management/tenant-form-modal';

@Component({
  selector: 'app-sub-tenant-list',
  imports: [PageHeader, DataTable, Modal, EntityForm, TenantFormModal, Icon, CanDirective],
  templateUrl: './sub-tenant-list.html',
})
export class SubTenantList {
  protected readonly service = inject(SubTenantService);
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(DataStore);
  private readonly tenants = inject(TenantService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly form = viewChild(EntityForm);

  protected readonly dialog = signal<{ row: SubTenant | null; readonly: boolean } | null>(null);
  protected readonly creatingTenant = signal(false);
  protected readonly defaults = { status: 'ACTIVE' };

  protected readonly fields = computed<FieldConfig[]>(() => [
    {
      key: 'tenantId',
      label: 'Tenant',
      type: 'select',
      required: true,
      full: true,
      hint: 'Not listed? Create the tenant here.',
      options: () => namedOptions(this.tenants.tenants()),
      action: this.permissions.can('tenants', 'add')
        ? { label: 'New Tenant', run: () => this.creatingTenant.set(true) }
        : undefined,
    },
    { key: 'name', label: 'Sub-Tenant Name', type: 'text', required: true },
    { key: 'division', label: 'Division (optional)', type: 'text' },
    { key: 'address', label: 'Address', type: 'textarea', required: true },
    { key: 'contactPerson', label: 'Contact Person', type: 'text', required: true },
    { key: 'contactPersonEmail', label: 'Contact Person Email', type: 'email', required: true },
    {
      key: 'contactPersonPhone',
      label: 'Contact Person Phone Number',
      type: 'tel',
      required: true,
    },
    { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'phone', label: 'Phone Number', type: 'tel', required: true },
    statusField,
  ]);

  protected readonly columns: Column<SubTenant>[] = [
    { key: 'name', label: 'Sub-Tenant', value: (s) => s.name },
    { key: 'tenant', label: 'Tenant', value: (s) => this.tenants.nameOf(s.tenantId), filter: true },
    { key: 'division', label: 'Division', value: (s) => s.division || '—' },
    { key: 'person', label: 'Contact Person', value: (s) => s.contactPerson },
    { key: 'phone', label: 'Phone', value: (s) => s.phone },
    { key: 'status', label: 'Status', value: (s) => s.status, badge: true, filter: true },
  ];

  protected readonly actions = computed<RowAction<SubTenant>[]>(() => {
    const edit = this.permissions.can('sub-tenants', 'edit');
    const remove = this.permissions.can('sub-tenants', 'delete');
    return [
      { id: 'view', label: 'View', icon: 'eye' },
      { id: 'edit', label: 'Edit', icon: 'pencil', show: () => edit },
      { id: 'delete', label: 'Delete', icon: 'trash-2', danger: true, show: () => remove },
    ];
  });

  protected open(row: SubTenant | null, readonly = false): void {
    this.dialog.set({ row, readonly });
  }

  protected tenantCreated(tenant: Tenant): void {
    this.creatingTenant.set(false);
    this.form()?.patch({ tenantId: tenant.id });
  }

  protected save(value: FormValue): void {
    const row = this.dialog()?.row;
    const payload = value as unknown as SubTenantPayload;
    const work = row ? this.service.update(row.id, payload) : this.service.create(payload);
    this.toast.run(work, row ? 'Sub-tenant updated.' : 'Sub-tenant added.', () =>
      this.dialog.set(null),
    );
  }

  protected async handle({ id, row }: RowActionEvent<SubTenant>): Promise<void> {
    if (id !== 'delete') {
      this.open(row, id === 'view');
      return;
    }
    const ok = await this.confirm.ask({
      title: 'Delete sub-tenant',
      message: `Delete ${row.name}?`,
      confirmText: 'Delete',
      danger: true,
    });
    if (ok) this.toast.run(this.service.delete(row.id), 'Sub-tenant deleted.');
  }
}
