import { Injectable, Signal, WritableSignal, computed, inject, signal } from '@angular/core';
import { Observable, defer, finalize, forkJoin, map, of, shareReplay, tap } from 'rxjs';
import { CollectionMap, CollectionName } from '../models';
import { DataProvider } from './data-provider';

/** Needed on every page. */
const SESSION: readonly CollectionName[] = ['users', 'modules', 'permissions', 'tenants'];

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
  private sessionLoaded = false;
  private justLoaded = new Set<CollectionName>();
  private pending: Observable<void> | null = null;

  private readonly active = signal(0);
  readonly loading = computed(() => this.active() > 0);

  select<K extends CollectionName>(name: K): Signal<CollectionMap[K][]> {
    return (this.state[name] as WritableSignal<CollectionMap[K][]>).asReadonly();
  }

  /** Loads what the menu, permission checks and top bar need, once per sign-in. */
  ensureSession(): Observable<void> {
    if (this.sessionLoaded) return of(undefined);
    return (this.pending ??= this.fetchAll(SESSION).pipe(
      tap(() => {
        this.sessionLoaded = true;
        this.justLoaded = new Set(SESSION);
      }),
      finalize(() => (this.pending = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    ));
  }

  /** Fetches the given collections afresh. Each screen asks for its own when it opens. */
  load(names: readonly CollectionName[]): Observable<void> {
    // Right after sign-in, do not request the session collections a second time.
    const wanted = names.filter((n) => !this.justLoaded.has(n));
    this.justLoaded.clear();
    return this.fetchAll(wanted);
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

  /** Empties the cache on login/logout, so one user never sees what another loaded. */
  clear(): void {
    this.sessionLoaded = false;
    this.justLoaded.clear();
    for (const name of Object.keys(this.state) as CollectionName[]) this.writable(name).set([]);
  }

  resetDemoData(): void {
    this.provider.reset();
    this.clear();
  }

  private fetchAll(names: readonly CollectionName[]): Observable<void> {
    if (!names.length) return of(undefined);
    return defer(() => {
      this.active.update((n) => n + 1);
      return forkJoin(names.map((n) => this.fetch(n))).pipe(
        map(() => undefined),
        finalize(() => this.active.update((n) => n - 1)),
      );
    });
  }

  private fetch<K extends CollectionName>(name: K): Observable<void> {
    return this.provider.list(name).pipe(map((rows) => this.writable(name).set(rows)));
  }

  private writable<K extends CollectionName>(name: K): WritableSignal<CollectionMap[K][]> {
    return this.state[name] as WritableSignal<CollectionMap[K][]>;
  }
}
