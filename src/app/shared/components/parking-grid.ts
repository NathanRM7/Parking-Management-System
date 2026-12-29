import { Component, computed, input, output } from '@angular/core';
import { GridSlot, SlotDisplayStatus } from '../../core/models';
import { titleCase } from '../../core/utils';
import { EmptyState } from './basics';
import { Icon } from './icon';

export const SLOT_STATUSES: { status: SlotDisplayStatus; icon: string; color: string }[] = [
  { status: 'AVAILABLE', icon: 'check', color: '#0aac23' },
  { status: 'RESERVED', icon: 'clock', color: '#fbb315' },
  { status: 'OCCUPIED', icon: 'log-in', color: '#dc3c3d' },
  { status: 'MAINTENANCE', icon: 'wrench', color: '#f18a59' },
  { status: 'INACTIVE', icon: 'ban', color: '#9a9a9a' },
];

/**
 * Visual map of a location's slots, grouped by floor. Purely presentational:
 * the same component serves admin, employee and customer booking screens.
 */
@Component({
  selector: 'app-parking-grid',
  imports: [Icon, EmptyState],
  templateUrl: './parking-grid.html',
  styleUrl: './parking-grid.scss',
})
export class ParkingGrid {
  readonly slots = input.required<GridSlot[]>();
  readonly selectedId = input<string | null>(null);
  /** Booking mode: only free slots can be picked. */
  readonly availableOnly = input(false);
  readonly slotClick = output<GridSlot>();

  protected readonly statuses = SLOT_STATUSES;
  protected readonly label = titleCase;

  protected readonly floors = computed(() => {
    const floors = new Map<string, GridSlot[]>();
    for (const item of this.slots()) {
      const list = floors.get(item.slot.floor) ?? [];
      list.push(item);
      floors.set(item.slot.floor, list);
    }
    return [...floors].map(([name, slots]) => ({
      name: name || (floors.size > 1 ? 'Unassigned' : ''),
      slots,
    }));
  });
}
