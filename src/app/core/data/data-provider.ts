import { Observable } from 'rxjs';
import { CollectionMap, CollectionName } from '../models';

/**
 * The only thing that knows where data lives. Swap the implementation
 * (see app.config.ts) to move from mock JSON to the REST API.
 */
export abstract class DataProvider {
  abstract list<K extends CollectionName>(name: K): Observable<CollectionMap[K][]>;
  abstract create<K extends CollectionName>(
    name: K,
    entity: CollectionMap[K],
  ): Observable<CollectionMap[K]>;
  abstract update<K extends CollectionName>(
    name: K,
    id: string,
    changes: Partial<CollectionMap[K]>,
  ): Observable<CollectionMap[K]>;
  abstract remove(name: CollectionName, id: string): Observable<void>;
  /** Restores the demo dataset (no-op against a real API). */
  abstract reset(): void;
}
