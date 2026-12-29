import { Component, computed, inject } from '@angular/core';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { ParkingSlotService } from '../../../core/services/parking-slot.service';
import { SubTenantService } from '../../../core/services/sub-tenant.service';
import { TenantService } from '../../../core/services/tenant.service';
import { UserService } from '../../../core/services/user.service';
import { PageHeader, StatCard } from '../../../shared/components/basics';
import { BarList, ChartPoint } from '../../../shared/components/charts';

@Component({
  selector: 'app-super-admin-dashboard',
  imports: [PageHeader, StatCard, BarList],
  templateUrl: './super-admin-dashboard.html',
})
export class SuperAdminDashboard {
  protected readonly tenants = inject(TenantService);
  protected readonly subTenants = inject(SubTenantService);
  protected readonly locations = inject(ParkingLocationService);
  protected readonly slots = inject(ParkingSlotService);
  private readonly users = inject(UserService);

  protected readonly adminCount = computed(
    () => this.users.users().filter((u) => u.role === 'ADMIN').length,
  );
  protected readonly active = computed(
    () => this.tenants.tenants().filter((t) => t.status === 'ACTIVE').length,
  );
  protected readonly inactive = computed(() => this.tenants.tenants().length - this.active());

  protected readonly statusPoints = computed<ChartPoint[]>(() => [
    { label: 'Active', value: this.active(), color: '#0aac23' },
    { label: 'Inactive', value: this.inactive(), color: '#9a9a9a' },
  ]);

  protected readonly slotPoints = computed<ChartPoint[]>(() => {
    const tenantOf = new Map(this.locations.locations().map((l) => [l.id, l.tenantId]));
    return this.tenants.tenants().map((t) => ({
      label: t.name,
      value: this.slots.slots().filter((s) => tenantOf.get(s.locationId) === t.id).length,
    }));
  });
}
