import { Component, computed, inject, signal } from '@angular/core';
import { DataStore } from '../../../core/data/data-store';
import { AppModule, PERMISSION_ACTIONS, ROLE_LABELS, Role } from '../../../core/models';
import { ModulePayload, ModuleService } from '../../../core/services/module.service';
import { PermissionService } from '../../../core/services/permission.service';
import { ToastService } from '../../../core/services/toast.service';
import { titleCase } from '../../../core/utils';
import { PageHeader } from '../../../shared/components/basics';
import {
  Column,
  DataTable,
  RowAction,
  RowActionEvent,
} from '../../../shared/components/data-table';
import { EntityForm, FieldConfig, FormValue } from '../../../shared/components/entity-form';
import { enumOptions } from '../../../shared/components/form-options';
import { ICON_NAMES, Icon } from '../../../shared/components/icon';
import { Modal } from '../../../shared/components/modal';
import { ConfirmService } from '../../../shared/dialogs/confirm-dialog';
import { CanDirective } from '../../../shared/directives/can.directive';

@Component({
  selector: 'app-module-list',
  imports: [PageHeader, DataTable, Modal, EntityForm, Icon, CanDirective],
  template: `
    <app-page-header heading="Modules" subtitle="Screens that can be assigned to users">
      <button
        *appCan="['modules', 'add']"
        type="button"
        class="btn btn-primary"
        (click)="dialog.set({ row: null })"
      >
        <app-icon name="plus" [size]="16" /> Add Module
      </button>
    </app-page-header>

    <app-data-table
      [rows]="service.modules()"
      [columns]="columns"
      [actions]="actions()"
      [loading]="store.loading()"
      [pageSize]="12"
      (action)="handle($event)"
    />

    @if (dialog(); as d) {
      <app-modal
        [heading]="d.row ? 'Edit Module' : 'Add Module'"
        [wide]="true"
        (closed)="dialog.set(null)"
      >
        <app-entity-form
          [fields]="fields()"
          [value]="d.row ?? defaults"
          (submitted)="save($event)"
          (cancelled)="dialog.set(null)"
        />
      </app-modal>
    }
  `,
})
export class ModuleList {
  protected readonly service = inject(ModuleService);
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(DataStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly dialog = signal<{ row: AppModule | null } | null>(null);
  protected readonly defaults = {
    section: 'Custom',
    icon: 'box',
    actions: ['view'],
    sortOrder: 90,
  };

  protected readonly fields = computed<FieldConfig[]>(() => [
    { key: 'name', label: 'Module Name', type: 'text', required: true },
    {
      key: 'key',
      label: 'Key',
      type: 'text',
      required: true,
      disabled: !!this.dialog()?.row,
      hint: 'Lowercase letters, numbers and hyphens.',
    },
    { key: 'section', label: 'Menu Section', type: 'text', required: true },
    {
      key: 'icon',
      label: 'Icon',
      type: 'select',
      required: true,
      options: () => ICON_NAMES.map((n) => ({ value: n, label: n })),
    },
    { key: 'sortOrder', label: 'Menu Order', type: 'number', required: true, min: 1 },
    { key: 'description', label: 'Description', type: 'textarea' },
    {
      key: 'roles',
      label: 'Can be assigned to',
      type: 'checkboxes',
      required: true,
      options: () =>
        (Object.keys(ROLE_LABELS) as Role[]).map((r) => ({ value: r, label: ROLE_LABELS[r] })),
    },
    {
      key: 'actions',
      label: 'Permission types',
      type: 'checkboxes',
      required: true,
      options: () => enumOptions(PERMISSION_ACTIONS),
    },
  ]);

  protected readonly columns: Column<AppModule>[] = [
    { key: 'name', label: 'Module', value: (m) => m.name },
    { key: 'section', label: 'Section', value: (m) => m.section, filter: true },
    { key: 'roles', label: 'Roles', value: (m) => m.roles.map((r) => ROLE_LABELS[r]).join(', ') },
    {
      key: 'actions',
      label: 'Permission Types',
      value: (m) => m.actions.map(titleCase).join(', '),
    },
    {
      key: 'status',
      label: 'Status',
      value: (m) => (m.isActive ? 'ACTIVE' : 'INACTIVE'),
      badge: true,
      filter: true,
    },
  ];

  protected readonly actions = computed<RowAction<AppModule>[]>(() => {
    const edit = this.permissions.can('modules', 'edit');
    const remove = this.permissions.can('modules', 'delete');
    return [
      { id: 'edit', label: 'Edit', icon: 'pencil', show: () => edit },
      {
        id: 'toggle',
        label: 'Activate / Deactivate',
        icon: 'power',
        show: (m) => edit && !m.isCore,
      },
      {
        id: 'delete',
        label: 'Delete',
        icon: 'trash-2',
        danger: true,
        show: (m) => remove && !m.isCore,
      },
    ];
  });

  protected save(value: FormValue): void {
    const row = this.dialog()?.row;
    const key = String(value['key']).toLowerCase();
    if (!/^[a-z0-9-]+$/.test(key)) {
      this.toast.error('The key may only contain lowercase letters, numbers and hyphens.');
      return;
    }
    const actions = value['actions'] as string[];
    const payload = {
      ...value,
      key,
      sortOrder: Number(value['sortOrder']),
      actions: PERMISSION_ACTIONS.filter((a) => a === 'view' || actions.includes(a)),
    } as unknown as ModulePayload;
    const work = row ? this.service.update(row.id, payload) : this.service.create(payload);
    this.toast.run(
      work,
      row ? 'Module updated.' : 'Module added. Assign it on the Permissions screen.',
      () => this.dialog.set(null),
    );
  }

  protected async handle({ id, row }: RowActionEvent<AppModule>): Promise<void> {
    if (id === 'edit') {
      this.dialog.set({ row });
    } else if (id === 'toggle') {
      this.toast.run(
        this.service.setActive(row, !row.isActive),
        `Module ${row.isActive ? 'deactivated' : 'activated'}.`,
      );
    } else if (id === 'delete') {
      const ok = await this.confirm.ask({
        title: 'Delete module',
        message: `Delete ${row.name}? Everyone who has it will lose access.`,
        confirmText: 'Delete',
        danger: true,
      });
      if (ok) this.toast.run(this.service.delete(row), 'Module deleted.');
    }
  }
}
