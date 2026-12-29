import { Component, inject, input, output } from '@angular/core';
import { Tenant } from '../../../core/models';
import { TenantPayload, TenantService } from '../../../core/services/tenant.service';
import { ToastService } from '../../../core/services/toast.service';
import { EntityForm, FieldConfig, FormValue } from '../../../shared/components/entity-form';
import { statusField } from '../../../shared/components/form-options';
import { Modal } from '../../../shared/components/modal';

const FIELDS: FieldConfig[] = [
  { key: 'name', label: 'Tenant Name', type: 'text', required: true },
  { key: 'code', label: 'Tenant Code', type: 'text', required: true },
  { key: 'address', label: 'Address', type: 'textarea', required: true },
  { key: 'contactPerson', label: 'Contact Person', type: 'text', required: true },
  { key: 'contactPersonEmail', label: 'Contact Person Email', type: 'email', required: true },
  { key: 'contactPersonPhone', label: 'Contact Person Phone Number', type: 'tel', required: true },
  { key: 'email', label: 'Tenant Email', type: 'email', required: true },
  { key: 'contactNumber', label: 'Tenant Contact Number', type: 'tel', required: true },
  statusField,
];

/** Reusable tenant form: used by tenant management and by the sub-tenant screen. */
@Component({
  selector: 'app-tenant-form-modal',
  imports: [Modal, EntityForm],
  template: `
    <app-modal [heading]="heading()" [wide]="true" (closed)="closed.emit()">
      <app-entity-form
        [fields]="fields"
        [value]="tenant() ?? defaults"
        [readonly]="readonly()"
        (submitted)="save($event)"
        (cancelled)="closed.emit()"
      />
    </app-modal>
  `,
})
export class TenantFormModal {
  readonly tenant = input<Tenant | null>(null);
  readonly readonly = input(false);
  readonly saved = output<Tenant>();
  readonly closed = output<void>();

  private readonly service = inject(TenantService);
  private readonly toast = inject(ToastService);
  protected readonly fields = FIELDS;
  protected readonly defaults = { status: 'ACTIVE' };

  protected heading(): string {
    if (this.readonly()) return 'Tenant Details';
    return this.tenant() ? 'Edit Tenant' : 'Add Tenant';
  }

  protected save(value: FormValue): void {
    const current = this.tenant();
    const payload = value as unknown as TenantPayload;
    const work = current ? this.service.update(current.id, payload) : this.service.create(payload);
    this.toast.run(work, current ? 'Tenant updated.' : 'Tenant added.', (tenant) =>
      this.saved.emit(tenant),
    );
  }
}
