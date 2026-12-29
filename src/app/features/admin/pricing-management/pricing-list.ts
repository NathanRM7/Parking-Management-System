import { Component, computed, inject, signal } from '@angular/core';
import { DataStore } from '../../../core/data/data-store';
import { PricingSlab } from '../../../core/models';
import { PermissionService } from '../../../core/services/permission.service';
import { PricingService, SlabPayload } from '../../../core/services/pricing.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatMoney } from '../../../core/utils';
import { PageHeader } from '../../../shared/components/basics';
import {
  Column,
  DataTable,
  RowAction,
  RowActionEvent,
} from '../../../shared/components/data-table';
import { EntityForm, FieldConfig, FormValue } from '../../../shared/components/entity-form';
import { Icon } from '../../../shared/components/icon';
import { Modal } from '../../../shared/components/modal';
import { ConfirmService } from '../../../shared/dialogs/confirm-dialog';
import { CanDirective } from '../../../shared/directives/can.directive';

@Component({
  selector: 'app-pricing-list',
  imports: [PageHeader, DataTable, Modal, EntityForm, Icon, CanDirective],
  template: `
    <app-page-header
      heading="Pricing"
      subtitle="A duration is charged at the smallest slab that covers it"
    >
      <button
        *appCan="['pricing', 'add']"
        type="button"
        class="btn btn-primary"
        (click)="dialog.set({ row: null })"
      >
        <app-icon name="plus" [size]="16" /> Add Slab
      </button>
    </app-page-header>

    <app-data-table
      [rows]="service.slabs()"
      [columns]="columns"
      [actions]="actions()"
      [loading]="store.loading()"
      (action)="handle($event)"
    />

    @if (dialog(); as d) {
      <app-modal [heading]="d.row ? 'Edit Slab' : 'Add Slab'" (closed)="dialog.set(null)">
        <app-entity-form
          [fields]="fields"
          [value]="d.row ?? defaults"
          (submitted)="save($event)"
          (cancelled)="dialog.set(null)"
        />
      </app-modal>
    }
  `,
})
export class PricingList {
  protected readonly service = inject(PricingService);
  protected readonly permissions = inject(PermissionService);
  protected readonly store = inject(DataStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly dialog = signal<{ row: PricingSlab | null } | null>(null);
  protected readonly defaults = { isActive: true };
  protected readonly fields: FieldConfig[] = [
    {
      key: 'durationHours',
      label: 'Duration (hours)',
      type: 'number',
      required: true,
      min: 1,
      max: 72,
    },
    { key: 'amount', label: 'Amount (₹)', type: 'number', required: true, min: 0 },
    { key: 'isActive', label: 'Active', type: 'toggle' },
  ];

  protected readonly columns: Column<PricingSlab>[] = [
    {
      key: 'duration',
      label: 'Duration',
      value: (s) => `${s.durationHours} hour${s.durationHours > 1 ? 's' : ''}`,
      sortBy: (s) => s.durationHours,
    },
    {
      key: 'amount',
      label: 'Amount',
      value: (s) => formatMoney(s.amount),
      sortBy: (s) => s.amount,
    },
    {
      key: 'status',
      label: 'Status',
      value: (s) => (s.isActive ? 'ACTIVE' : 'INACTIVE'),
      badge: true,
    },
  ];

  protected readonly actions = computed<RowAction<PricingSlab>[]>(() => {
    const edit = this.permissions.can('pricing', 'edit');
    const remove = this.permissions.can('pricing', 'delete');
    return edit || remove
      ? [
          { id: 'edit', label: 'Edit', icon: 'pencil', show: () => edit },
          { id: 'delete', label: 'Delete', icon: 'trash-2', danger: true, show: () => remove },
        ]
      : [];
  });

  protected save(value: FormValue): void {
    const row = this.dialog()?.row;
    const payload: SlabPayload = {
      durationHours: Math.floor(Number(value['durationHours'])),
      amount: Number(value['amount']),
      isActive: !!value['isActive'],
    };
    const work = row ? this.service.update(row.id, payload) : this.service.create(payload);
    this.toast.run(work, row ? 'Pricing updated.' : 'Slab added.', () => this.dialog.set(null));
  }

  protected async handle({ id, row }: RowActionEvent<PricingSlab>): Promise<void> {
    if (id === 'edit') {
      this.dialog.set({ row });
      return;
    }
    const ok = await this.confirm.ask({
      title: 'Delete slab',
      message: `Delete the ${row.durationHours}-hour slab?`,
      confirmText: 'Delete',
      danger: true,
    });
    if (ok) this.toast.run(this.service.delete(row.id), 'Slab deleted.');
  }
}
