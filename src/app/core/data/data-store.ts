import { Injectable, Signal, WritableSignal, inject, signal } from '@angular/core';
import { Observable, finalize, forkJoin, map, of, shareReplay, tap } from 'rxjs';
import { CollectionMap, CollectionName } from '../models';
import { DataProvider } from './data-provider';

type State = { [K in CollectionName]: WritableSignal<CollectionMap[K][]> };

const createState = (): State => ({
  users: signal([]),
  tenants: signal([]),
  subTenants: signal([]),
  locations: signal([]),
  slots: signal([]),
  modules: signal([]),
  permissions: signal([]),
  bookings: signal([]),
  pricing: signal([]),
  employees: signal([]),
  customers: signal([]),
});

/** Signal cache over the DataProvider. Services read and write through this. */
@Injectable({ providedIn: 'root' })
export class DataStore {
  private readonly provider = inject(DataProvider);
  private readonly state = createState();
  private loaded = false;
  private pending: Observable<void> | null = null;

  readonly loading = signal(false);

  select<K extends CollectionName>(name: K): Signal<CollectionMap[K][]> {
    return (this.state[name] as WritableSignal<CollectionMap[K][]>).asReadonly();
  }

  /** Loads every collection once; route guards wait on this. */
  ensureLoaded(): Observable<void> {
    if (this.loaded) return of(undefined);
    if (this.pending) return this.pending;
    this.loading.set(true);
    const names = Object.keys(this.state) as CollectionName[];
    this.pending = forkJoin(names.map((n) => this.fetch(n))).pipe(
      map(() => {
        this.loaded = true;
      }),
      finalize(() => {
        this.pending = null;
        this.loading.set(false);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.pending;
  }

  create<K extends CollectionName>(
    name: K,
    entity: CollectionMap[K],
  ): Observable<CollectionMap[K]> {
    return this.provider
      .create(name, entity)
      .pipe(tap((created) => this.writable(name).update((rows) => [...rows, created])));
  }

  update<K extends CollectionName>(
    name: K,
    id: string,
    changes: Partial<CollectionMap[K]>,
  ): Observable<CollectionMap[K]> {
    return this.provider
      .update(name, id, changes)
      .pipe(
        tap((updated) =>
          this.writable(name).update((rows) => rows.map((r) => (r.id === id ? updated : r))),
        ),
      );
  }

  remove(name: CollectionName, id: string): Observable<void> {
    return this.provider.remove(name, id).pipe(
      tap(() => {
        const target = this.state[name] as unknown as WritableSignal<{ id: string }[]>;
        target.update((rows) => rows.filter((r) => r.id !== id));
      }),
    );
  }

  /** Drops the cache, e.g. on login/logout when the server would return different data. */
  clear(): void {
    this.loaded = false;
  }

  resetDemoData(): void {
    this.provider.reset();
    this.clear();
  }

  private fetch<K extends CollectionName>(name: K): Observable<void> {
    return this.provider.list(name).pipe(map((rows) => this.writable(name).set(rows)));
  }

  private writable<K extends CollectionName>(name: K): WritableSignal<CollectionMap[K][]> {
    return this.state[name] as WritableSignal<CollectionMap[K][]>;
  }
}
