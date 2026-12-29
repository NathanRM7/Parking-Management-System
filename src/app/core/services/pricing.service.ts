import { Injectable, computed, inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { DataStore } from '../data/data-store';
import { PriceQuote, PricingSlab } from '../models';
import { newId } from '../utils';

export type SlabPayload = Omit<PricingSlab, 'id'>;

@Injectable({ providedIn: 'root' })
export class PricingService {
  private readonly store = inject(DataStore);

  readonly slabs = computed(() =>
    [...this.store.select('pricing')()].sort((a, b) => a.durationHours - b.durationHours),
  );
  readonly activeSlabs = computed(() => this.slabs().filter((s) => s.isActive));
  /** Longest bookable duration. */
  readonly maxHours = computed(() => this.activeSlabs().at(-1)?.durationHours ?? 0);

  /**
   * The single place that turns a duration into a price: the smallest active
   * slab that covers the requested hours. Change the rule here only.
   */
  quote(hours: number): PriceQuote | null {
    if (!(hours > 0)) return null;
    const slab = this.activeSlabs().find((s) => s.durationHours >= hours);
    return slab
      ? { requestedHours: hours, slabHours: slab.durationHours, amount: slab.amount }
      : null;
  }

  create(payload: SlabPayload): Observable<PricingSlab> {
    if (this.durationTaken(payload.durationHours)) return this.duplicate(payload.durationHours);
    return this.store.create('pricing', { ...payload, id: newId('slab') });
  }

  update(id: string, payload: SlabPayload): Observable<PricingSlab> {
    if (this.durationTaken(payload.durationHours, id)) {
      return this.duplicate(payload.durationHours);
    }
    return this.store.update('pricing', id, payload);
  }

  delete(id: string): Observable<void> {
    return this.store.remove('pricing', id);
  }

  private durationTaken(hours: number, exceptId?: string): boolean {
    return this.slabs().some((s) => s.id !== exceptId && s.durationHours === hours);
  }

  private duplicate(hours: number): Observable<never> {
    return throwError(() => new Error(`A slab for ${hours} hour(s) already exists.`));
  }
}
