import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CollectionMap, CollectionName } from '../models';
import { DataProvider } from './data-provider';

const ENDPOINTS: Record<CollectionName, string> = {
  users: 'users',
  tenants: 'tenants',
  subTenants: 'sub-tenants',
  locations: 'parking-locations',
  slots: 'parking-slots',
  modules: 'modules',
  permissions: 'permissions',
  bookings: 'bookings',
  pricing: 'pricing-slabs',
  employees: 'employees',
  customers: 'customers',
};

/** REST implementation, used when environment.useMockData is false. */
@Injectable()
export class HttpDataProvider extends DataProvider {
  private readonly http = inject(HttpClient);

  list<K extends CollectionName>(name: K): Observable<CollectionMap[K][]> {
    return this.http.get<CollectionMap[K][]>(this.url(name));
  }

  create<K extends CollectionName>(
    name: K,
    entity: CollectionMap[K],
  ): Observable<CollectionMap[K]> {
    return this.http.post<CollectionMap[K]>(this.url(name), entity);
  }

  update<K extends CollectionName>(
    name: K,
    id: string,
    changes: Partial<CollectionMap[K]>,
  ): Observable<CollectionMap[K]> {
    return this.http.patch<CollectionMap[K]>(
      `${this.url(name)}/${encodeURIComponent(id)}`,
      changes,
    );
  }

  remove(name: CollectionName, id: string): Observable<void> {
    return this.http.delete<void>(`${this.url(name)}/${encodeURIComponent(id)}`);
  }

  reset(): void {
    // Server data is not reset from the client.
  }

  private url(name: CollectionName): string {
    return `${environment.apiBaseUrl}/${ENDPOINTS[name]}`;
  }
}
