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
  template: `
    <ul class="legend">
      @for (item of statuses; track item.status) {
        <li>
          <span class="swatch" [class]="'slot-' + item.status.toLowerCase()">
            <app-icon [name]="item.icon" [size]="11" />
          </span>
          {{ label(item.status) }}
        </li>
      }
      <li><app-icon name="bike" [size]="16" /> Bike</li>
      <li><app-icon name="car" [size]="16" /> Car</li>
    </ul>

    @for (floor of floors(); track floor.name) {
      @if (floor.name) {
        <h4 class="floor-title">{{ floor.name }}</h4>
      }
      <div class="slot-grid">
        @for (item of floor.slots; track item.slot.id) {
          <button
            type="button"
            class="slot"
            [class]="
              'slot slot-' +
              item.status.toLowerCase() +
              ' slot-type-' +
              item.slot.type.toLowerCase()
            "
            [class.selected]="item.slot.id === selectedId()"
            [disabled]="availableOnly() && item.status !== 'AVAILABLE'"
            [attr.aria-pressed]="availableOnly() ? item.slot.id === selectedId() : null"
            [attr.aria-label]="
              label(item.slot.type) + ' slot ' + item.slot.slotNumber + ', ' + label(item.status)
            "
            (click)="slotClick.emit(item)"
          >
            <app-icon [name]="item.slot.type === 'BIKE' ? 'bike' : 'car'" [size]="22" />
            <strong>{{ item.slot.slotNumber }}</strong>
            <small>{{ label(item.status) }}</small>
          </button>
        }
      </div>
    } @empty {
      <app-empty-state message="No slots to show." icon="square-parking" />
    }
  `,
  styles: ':host { display: block; }',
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
