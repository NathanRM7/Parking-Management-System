import { Injectable, inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { DataStore } from '../data/data-store';
import { SubTenant } from '../models';
import { newId } from '../utils';

export type SubTenantPayload = Omit<SubTenant, 'id'>;

@Injectable({ providedIn: 'root' })
export class SubTenantService {
  private readonly store = inject(DataStore);
  readonly subTenants = this.store.select('subTenants');

  nameOf(id: string | null): string {
    return this.subTenants().find((s) => s.id === id)?.name ?? '—';
  }

  forTenant(tenantId: string): SubTenant[] {
    return this.subTenants().filter((s) => s.tenantId === tenantId);
  }

  create(payload: SubTenantPayload): Observable<SubTenant> {
    return this.store.create('subTenants', { ...payload, id: newId('sub') });
  }

  update(id: string, payload: SubTenantPayload): Observable<SubTenant> {
    const current = this.subTenants().find((s) => s.id === id);
    if (current && current.tenantId !== payload.tenantId && this.hasLocations(id)) {
      return throwError(
        () =>
          new Error('Move or delete this sub-tenant’s parking locations before changing tenant.'),
      );
    }
    return this.store.update('subTenants', id, payload);
  }

  delete(id: string): Observable<void> {
    if (this.hasLocations(id)) {
      return throwError(() => new Error('This sub-tenant still has parking locations.'));
    }
    return this.store.remove('subTenants', id);
  }

  private hasLocations(id: string): boolean {
    return this.store
      .select('locations')()
      .some((l) => l.subTenantId === id);
  }
}
