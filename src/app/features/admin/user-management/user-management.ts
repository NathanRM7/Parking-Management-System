import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { DataStore } from '../../../core/data/data-store';
import { Customer, Employee, User } from '../../../core/models';
import { CustomerService } from '../../../core/services/customer.service';
import { EmployeeService } from '../../../core/services/employee.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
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

type Tab = 'employees' | 'customers';

interface Person {
  /** Profile id. */
  id: string;
  user: User;
  profile: Employee | Customer;
}

@Component({
  selector: 'app-user-management',
  imports: [PageHeader, DataTable, Modal, EntityForm, Icon, CanDirective],
  template: `
    <app-page-header heading="User Management" subtitle="Technicians and customers">
      <button
        *appCan="['users', 'add']"
        type="button"
        class="btn btn-primary"
        (click)="dialog.set({ row: null })"
      >
        <app-icon name="plus" [size]="16" /> Add
        {{ tab() === 'employees' ? 'Employee' : 'Customer' }}
      </button>
    </app-page-header>

    <div class="btn-group mb-3" role="group" aria-label="User type">
      @for (item of tabs; track item.id) {
        <button
          type="button"
          class="btn"
          [class]="tab() === item.id ? 'btn-primary' : 'btn-outline-primary'"
          (click)="tab.set(item.id)"
        >
          {{ item.label }}
        </button>
      }
    </div>

    <app-data-table
      [rows]="people()"
      [columns]="columns()"
      [actions]="actions()"
      [loading]="store.loading()"
      [exportName]="permissions.can('users', 'export') ? tab() : ''"
      (action)="handle($event)"
    />

    @if (dialog(); as d) {
      <app-modal
        [heading]="(d.row ? 'Edit ' : 'Add ') + (tab() === 'employees' ? 'Employee' : 'Customer')"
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
export class UserManagement {
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(DataStore);
  private readonly auth = inject(AuthService);
  private readonly users = inject(UserService);
  private readonly employees = inject(EmployeeService);
  private readonly customers = inject(CustomerService);
  private readonly tenants = inject(TenantService);
  private readonly locations = inject(ParkingLocationService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);

  protected readonly tabs: { id: Tab; label: string }[] = [
    { id: 'employees', label: 'Technicians / Employees' },
    { id: 'customers', label: 'Customers' },
  ];
  protected readonly tab = signal<Tab>('employees');
  protected readonly dialog = signal<{ row: Person | null } | null>(null);

  private readonly ownTenant = computed(() =>
    this.auth.user()?.role === 'SUPER_ADMIN' ? null : (this.auth.user()?.tenantId ?? null),
  );

  protected readonly people = computed<Person[]>(() => {
    const profiles: (Employee | Customer)[] =
      this.tab() === 'employees' ? this.employees.employees() : this.customers.customers();
    const tenant = this.ownTenant();
    return profiles.flatMap((profile) => {
      const user = this.users.byId(profile.userId);
      return user && (!tenant || user.tenantId === tenant)
        ? [{ id: profile.id, user, profile }]
        : [];
    });
  });

  protected readonly columns = computed<Column<Person>[]>(() => [
    { key: 'name', label: 'Name', value: (p) => p.user.name },
    { key: 'username', label: 'Username', value: (p) => p.user.username },
    {
      key: 'tenant',
      label: 'Tenant',
      value: (p) => this.tenants.nameOf(p.user.tenantId),
      filter: true,
    },
    this.tab() === 'employees'
      ? { key: 'code', label: 'Employee Code', value: (p) => (p.profile as Employee).employeeCode }
      : { key: 'vehicle', label: 'Vehicle', value: (p) => (p.profile as Customer).vehicleNumber },
    {
      key: 'locations',
      label: 'Assigned Locations',
      value: (p) => p.profile.locationIds.map((id) => this.locations.nameOf(id)).join(', ') || '—',
    },
    { key: 'status', label: 'Status', value: (p) => p.user.status, badge: true, filter: true },
  ]);

  protected readonly actions = computed<RowAction<Person>[]>(() => {
    const edit = this.permissions.can('users', 'edit');
    const remove = this.permissions.can('users', 'delete');
    // Super Admin configures admins only; admins configure these users.
    const assign =
      this.permissions.manageableRoles().includes('TECHNICIAN') &&
      this.permissions.can('permissions');
    return [
      { id: 'edit', label: 'Edit', icon: 'pencil', show: () => edit },
      { id: 'toggle', label: 'Activate / Deactivate', icon: 'power', show: () => edit },
      { id: 'permissions', label: 'Assign modules', icon: 'key-round', show: () => assign },
      { id: 'delete', label: 'Delete', icon: 'trash-2', danger: true, show: () => remove },
    ];
  });

  protected readonly formValue = computed(() => {
    const row = this.dialog()?.row;
    if (row)
      return { ...row.profile, ...row.user, password: '', locationIds: row.profile.locationIds };
    return { status: 'ACTIVE', tenantId: this.ownTenant() ?? '' };
  });

  protected readonly fields = computed<FieldConfig[]>(() => {
    const profile: FieldConfig[] =
      this.tab() === 'employees'
        ? [
            { key: 'employeeCode', label: 'Employee Code', type: 'text', required: true },
            { key: 'designation', label: 'Designation', type: 'text', required: true },
          ]
        : [
            { key: 'vehicleNumber', label: 'Vehicle Number', type: 'text', required: true },
            { key: 'address', label: 'Address', type: 'text' },
          ];
    return [
      {
        key: 'tenantId',
        label: 'Tenant',
        type: 'select',
        required: true,
        full: true,
        disabled: !!this.ownTenant(),
        resets: ['locationIds'],
        options: () => namedOptions(this.tenants.tenants()),
      },
      ...accountFields(!this.dialog()?.row),
      ...profile,
      {
        key: 'locationIds',
        label: 'Assigned Parking Locations',
        type: 'checkboxes',
        options: (v) =>
          namedOptions(this.locations.visible().filter((l) => l.tenantId === v['tenantId'])),
      },
    ];
  });

  protected save(value: FormValue): void {
    const row = this.dialog()?.row;
    const tenantId = String(value['tenantId']);
    const locationIds = (value['locationIds'] as string[] | null) ?? [];
    let work;
    if (this.tab() === 'employees') {
      const account = toAccount(value, 'TECHNICIAN', tenantId);
      const profile = {
        employeeCode: String(value['employeeCode']),
        designation: String(value['designation']),
        locationIds,
      };
      work = row
        ? this.employees.update(row.id, account, profile)
        : this.employees.create(account, profile);
    } else {
      const account = toAccount(value, 'CUSTOMER', tenantId);
      const profile = {
        vehicleNumber: String(value['vehicleNumber']).toUpperCase(),
        address: String(value['address']),
        locationIds,
      };
      work = row
        ? this.customers.update(row.id, account, profile)
        : this.customers.create(account, profile);
    }
    this.toast.run<unknown>(
      work,
      row ? 'User updated.' : 'User added. Assign modules on the Permissions screen.',
      () => this.dialog.set(null),
    );
  }

  protected async handle({ id, row }: RowActionEvent<Person>): Promise<void> {
    if (id === 'edit') {
      this.dialog.set({ row });
    } else if (id === 'toggle') {
      const next = row.user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      this.toast.run(
        this.users.setStatus(row.user.id, next),
        `User ${next === 'ACTIVE' ? 'activated' : 'deactivated'}.`,
      );
    } else if (id === 'permissions') {
      void this.router.navigate(['/permissions'], { queryParams: { user: row.user.id } });
    } else if (id === 'delete') {
      const ok = await this.confirm.ask({
        title: 'Delete user',
        message: `Delete ${row.user.name}'s account?`,
        confirmText: 'Delete',
        danger: true,
      });
      if (!ok) return;
      const work =
        this.tab() === 'employees' ? this.employees.delete(row.id) : this.customers.delete(row.id);
      this.toast.run(work, 'User deleted.');
    }
  }
}
