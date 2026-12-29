import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DataStore } from '../../../core/data/data-store';
import { User } from '../../../core/models';
import { PermissionService } from '../../../core/services/permission.service';
import { TenantService } from '../../../core/services/tenant.service';
import { ToastService } from '../../../core/services/toast.service';
import { UserService } from '../../../core/services/user.service';
import { accountFields, toAccount } from '../../../shared/components/account-fields';
import { PageHeader } from '../../../shared/components/basics';
import {
  Column,
  DataTable,
  RowAction,
  RowActionEvent,
} from '../../../shared/components/data-table';
import { EntityForm, FieldConfig, FormValue } from '../../../shared/components/entity-form';
import { namedOptions } from '../../../shared/components/form-options';
import { Icon } from '../../../shared/components/icon';
import { Modal } from '../../../shared/components/modal';
import { ConfirmService } from '../../../shared/dialogs/confirm-dialog';
import { CanDirective } from '../../../shared/directives/can.directive';

@Component({
  selector: 'app-admin-user-list',
  imports: [PageHeader, DataTable, Modal, EntityForm, Icon, CanDirective],
  template: `
    <app-page-header heading="Admin Users" subtitle="Each admin manages one tenant">
      <button
        *appCan="['admin-users', 'add']"
        type="button"
        class="btn btn-primary"
        (click)="dialog.set({ row: null })"
      >
        <app-icon name="plus" [size]="16" /> Add Admin
      </button>
    </app-page-header>

    <app-data-table
      [rows]="admins()"
      [columns]="columns"
      [actions]="actions()"
      [loading]="store.loading()"
      [exportName]="permissions.can('admin-users', 'export') ? 'admin-users' : ''"
      (action)="handle($event)"
    />

    @if (dialog(); as d) {
      <app-modal
        [heading]="d.row ? 'Edit Admin' : 'Add Admin'"
        [wide]="true"
        (closed)="dialog.set(null)"
      >
        <app-entity-form
          [fields]="fields()"
          [value]="formValue()"
          (submitted)="save($event)"
          (cancelled)="dialog.set(null)"
        />
      </app-modal>
    }
  `,
})
export class AdminUserList {
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(DataStore);
  private readonly users = inject(UserService);
  private readonly tenants = inject(TenantService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);

  protected readonly dialog = signal<{ row: User | null } | null>(null);
  protected readonly admins = computed(() => this.users.users().filter((u) => u.role === 'ADMIN'));

  protected readonly formValue = computed(() => {
    const row = this.dialog()?.row;
    return row ? { ...row, password: '' } : { status: 'ACTIVE' };
  });

  protected readonly fields = computed<FieldConfig[]>(() => [
    {
      key: 'tenantId',
      label: 'Tenant',
      type: 'select',
      required: true,
      full: true,
      options: () => namedOptions(this.tenants.tenants()),
    },
    ...accountFields(!this.dialog()?.row),
  ]);

  protected readonly columns: Column<User>[] = [
    { key: 'name', label: 'Name', value: (u) => u.name },
    { key: 'username', label: 'Username', value: (u) => u.username },
    { key: 'tenant', label: 'Tenant', value: (u) => this.tenants.nameOf(u.tenantId), filter: true },
    { key: 'email', label: 'Email', value: (u) => u.email },
    { key: 'status', label: 'Status', value: (u) => u.status, badge: true, filter: true },
  ];

  protected readonly actions = computed<RowAction<User>[]>(() => {
    const edit = this.permissions.can('admin-users', 'edit');
    const remove = this.permissions.can('admin-users', 'delete');
    return [
      { id: 'edit', label: 'Edit', icon: 'pencil', show: () => edit },
      { id: 'toggle', label: 'Activate / Deactivate', icon: 'power', show: () => edit },
      {
        id: 'permissions',
        label: 'Assign modules',
        icon: 'key-round',
        show: () => this.permissions.can('permissions'),
      },
      { id: 'delete', label: 'Delete', icon: 'trash-2', danger: true, show: () => remove },
    ];
  });

  protected save(value: FormValue): void {
    const row = this.dialog()?.row;
    const account = toAccount(value, 'ADMIN', String(value['tenantId']));
    const work = row ? this.users.update(row.id, account) : this.users.create(account);
    this.toast.run(
      work,
      row ? 'Admin updated.' : 'Admin added. Assign modules so they can sign in to something.',
      () => this.dialog.set(null),
    );
  }

  protected async handle({ id, row }: RowActionEvent<User>): Promise<void> {
    if (id === 'edit') {
      this.dialog.set({ row });
    } else if (id === 'toggle') {
      const next = row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      this.toast.run(
        this.users.setStatus(row.id, next),
        `Admin ${next === 'ACTIVE' ? 'activated' : 'deactivated'}.`,
      );
    } else if (id === 'permissions') {
      void this.router.navigate(['/permissions'], { queryParams: { user: row.id } });
    } else if (id === 'delete') {
      const ok = await this.confirm.ask({
        title: 'Delete admin',
        message: `Delete ${row.name}'s account?`,
        confirmText: 'Delete',
        danger: true,
      });
      if (ok) this.toast.run(this.users.delete(row.id), 'Admin deleted.');
    }
  }
}
