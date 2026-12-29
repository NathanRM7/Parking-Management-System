import { Injectable, computed, inject } from '@angular/core';
import { Observable, concat, last, throwError } from 'rxjs';
import { DataStore } from '../data/data-store';
import { AppModule } from '../models';
import { newId } from '../utils';

export type ModulePayload = Pick<
  AppModule,
  'name' | 'key' | 'section' | 'icon' | 'description' | 'roles' | 'actions' | 'sortOrder'
>;

@Injectable({ providedIn: 'root' })
export class ModuleService {
  private readonly store = inject(DataStore);

  readonly modules = computed(() =>
    [...this.store.select('modules')()].sort((a, b) => a.sortOrder - b.sortOrder),
  );

  byKey(key: string): AppModule | undefined {
    return this.modules().find((m) => m.key === key);
  }

  /** New modules open on a generic page until a feature route is built for them. */
  create(payload: ModulePayload): Observable<AppModule> {
    if (this.byKey(payload.key)) {
      return throwError(() => new Error(`Module key "${payload.key}" already exists.`));
    }
    return this.store.create('modules', {
      ...payload,
      id: newId('mod'),
      path: `/m/${payload.key}`,
      isActive: true,
      isCore: false,
    });
  }

  /** The key and path are fixed after creation because routes and grants depend on them. */
  update(id: string, payload: ModulePayload): Observable<AppModule> {
    const { key: _, ...changes } = payload;
    return this.store.update('modules', id, changes);
  }

  setActive(module: AppModule, isActive: boolean): Observable<AppModule> {
    if (module.isCore) return this.coreError();
    return this.store.update('modules', module.id, { isActive });
  }

  delete(module: AppModule): Observable<unknown> {
    if (module.isCore) return this.coreError();
    const grants = this.store
      .select('permissions')()
      .filter((g) => g.moduleId === module.id);
    return concat(
      ...grants.map((g) => this.store.remove('permissions', g.id)),
      this.store.remove('modules', module.id),
    ).pipe(last());
  }

  private coreError(): Observable<never> {
    return throwError(() => new Error('Core modules cannot be disabled or deleted.'));
  }
}
