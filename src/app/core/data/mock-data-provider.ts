import { Injectable } from '@angular/core';
import { Observable, defer, delay, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import bookings from '../../mock-data/bookings.json';
import customers from '../../mock-data/customers.json';
import employees from '../../mock-data/employees.json';
import modules from '../../mock-data/modules.json';
import locations from '../../mock-data/parking-locations.json';
import slots from '../../mock-data/parking-slots.json';
import pricing from '../../mock-data/pricing.json';
import permissions from '../../mock-data/role-permissions.json';
import subTenants from '../../mock-data/sub-tenants.json';
import tenants from '../../mock-data/tenants.json';
import users from '../../mock-data/users.json';
import { CollectionMap, CollectionName } from '../models';
import { DataProvider } from './data-provider';

type Database = { [K in CollectionName]: CollectionMap[K][] };

const STORAGE_KEY = 'pms.db.v1';

/** Turns "@now+90" (minutes) into an ISO timestamp, rounded to 5 minutes. */
function resolveRelativeDates(json: string, now: number): string {
  const step = 5 * 60_000;
  return json.replace(/"@now([+-]\d+)"/g, (_, minutes: string) => {
    const time = Math.round((now + Number(minutes) * 60_000) / step) * step;
    return `"${new Date(time).toISOString()}"`;
  });
}

function seed(): Database {
  const raw = {
    users,
    tenants,
    subTenants,
    locations,
    slots,
    modules,
    permissions,
    bookings,
    pricing,
    employees,
    customers,
  };
  return JSON.parse(resolveRelativeDates(JSON.stringify(raw), Date.now())) as Database;
}

/** In-browser stand-in for the API. Data survives page reloads through localStorage. */
@Injectable()
export class MockDataProvider extends DataProvider {
  private memory: Database | null = null;

  list<K extends CollectionName>(name: K): Observable<CollectionMap[K][]> {
    return this.respond(() => this.read()[name] as CollectionMap[K][]);
  }

  create<K extends CollectionName>(
    name: K,
    entity: CollectionMap[K],
  ): Observable<CollectionMap[K]> {
    return this.respond(() => {
      const db = this.read();
      (db[name] as CollectionMap[K][]).push(entity);
      this.write(db);
      return entity;
    });
  }

  update<K extends CollectionName>(
    name: K,
    id: string,
    changes: Partial<CollectionMap[K]>,
  ): Observable<CollectionMap[K]> {
    return this.respond(() => {
      const db = this.read();
      const rows = db[name] as CollectionMap[K][];
      const index = rows.findIndex((r) => r.id === id);
      if (index < 0) throw new Error('Record not found. It may have been deleted.');
      rows[index] = { ...rows[index], ...changes, id };
      this.write(db);
      return rows[index];
    });
  }

  remove(name: CollectionName, id: string): Observable<void> {
    return this.respond(() => {
      const db = this.read();
      const rows = db[name] as { id: string }[];
      const index = rows.findIndex((r) => r.id === id);
      if (index >= 0) rows.splice(index, 1);
      this.write(db);
    });
  }

  reset(): void {
    this.memory = null;
    localStorage.removeItem(STORAGE_KEY);
  }

  /** Writes apply immediately; only the response is delayed, like a network round trip. */
  private respond<T>(work: () => T): Observable<T> {
    return defer(() => {
      const result = work();
      const response = of(result);
      return environment.mockLatencyMs ? response.pipe(delay(environment.mockLatencyMs)) : response;
    });
  }

  private read(): Database {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored) as Database;
    if (!this.memory) {
      this.memory = seed();
      this.write(this.memory);
    }
    return this.memory;
  }

  private write(db: Database): void {
    this.memory = db;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }
}
