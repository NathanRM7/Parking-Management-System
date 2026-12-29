import { Injectable, inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { DataStore } from '../data/data-store';
import { ActiveStatus, Tenant } from '../models';
import { newId } from '../utils';

export type TenantPayload = Omit<Tenant, 'id'>;

@Injectable({ providedIn: 'root' })
export class TenantService {
  private readonly store = inject(DataStore);
  readonly tenants = this.store.select('tenants');

  nameOf(id: string | null): string {
    return this.tenants().find((t) => t.id === id)?.name ?? '—';
  }

  isActive(id: string): boolean {
    return this.tenants().find((t) => t.id === id)?.status === 'ACTIVE';
  }

  create(payload: TenantPayload): Observable<Tenant> {
    if (this.codeTaken(payload.code)) return this.duplicate(payload.code);
    return this.store.create('tenants', { ...payload, id: newId('ten') });
  }

  update(id: string, payload: TenantPayload): Observable<Tenant> {
    if (this.codeTaken(payload.code, id)) return this.duplicate(payload.code);
    return this.store.update('tenants', id, payload);
  }

  setStatus(id: string, status: ActiveStatus): Observable<Tenant> {
    return this.store.update('tenants', id, { status });
  }

  delete(id: string): Observable<void> {
    const inUse =
      this.store
        .select('subTenants')()
        .some((s) => s.tenantId === id) ||
      this.store
        .select('locations')()
        .some((l) => l.tenantId === id) ||
      this.store
        .select('users')()
        .some((u) => u.tenantId === id);
    if (inUse) {
      return throwError(
        () =>
          new Error(
            'This tenant still has sub-tenants, locations or users. Remove them first, or deactivate the tenant.',
          ),
      );
    }
    return this.store.remove('tenants', id);
  }

  private codeTaken(code: string, exceptId?: string): boolean {
    const wanted = code.trim().toLowerCase();
    return this.tenants().some((t) => t.id !== exceptId && t.code.toLowerCase() === wanted);
  }

  private duplicate(code: string): Observable<never> {
    return throwError(() => new Error(`Tenant code "${code}" is already in use.`));
  }
}
