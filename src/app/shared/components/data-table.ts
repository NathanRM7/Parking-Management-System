import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { downloadCsv, titleCase } from '../../core/utils';
import { StatusBadge, EmptyState } from './basics';
import { Dropdown, Option } from './dropdown';
import { Icon } from './icon';

export interface Column<T> {
  key: string;
  label: string;
  value: (row: T) => string | number;
  /** Render the value as a status badge. */
  badge?: boolean;
  /** Offer a filter dropdown with the distinct values of this column. */
  filter?: boolean;
  /** Sort by this instead of the displayed value (dates, money). */
  sortBy?: (row: T) => string | number;
}

export interface RowAction<T> {
  id: string;
  label: string;
  icon: string;
  danger?: boolean;
  show?: (row: T) => boolean;
}

export interface RowActionEvent<T> {
  id: string;
  row: T;
}

@Component({
  selector: 'app-data-table',
  imports: [StatusBadge, EmptyState, Dropdown, Icon],
  template: `
    <div class="card">
      <div class="table-toolbar">
        <label class="search-box">
          <app-icon name="search" [size]="16" />
          <input
            type="search"
            class="form-control"
            placeholder="Search…"
            aria-label="Search"
            [value]="term()"
            (input)="term.set($any($event.target).value)"
          />
        </label>
        @for (filter of filters(); track filter.key) {
          <app-dropdown
            class="table-filter"
            [options]="filter.options"
            [placeholder]="'All: ' + filter.label"
            [label]="filter.label"
            [value]="selected()[filter.key] ?? ''"
            (selected)="setFilter(filter.key, $event)"
          />
        }
        @if (exportName()) {
          <button type="button" class="btn btn-outline-secondary ms-auto" (click)="export()">
            <app-icon name="download" [size]="16" /> Export
          </button>
        }
      </div>

      @if (loading()) {
        <div class="empty-state">
          <div class="spinner-border text-primary" role="status"></div>
          <p>Loading…</p>
        </div>
      } @else if (!filtered().length) {
        <app-empty-state
          [message]="rows().length ? 'No records match your search.' : emptyMessage()"
        />
      } @else {
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead>
              <tr>
                @for (column of columns(); track column.key) {
                  <th scope="col" [attr.aria-sort]="ariaSort(column.key)">
                    <button type="button" class="sort" (click)="toggleSort(column.key)">
                      {{ column.label }}
                      @if (sort().key === column.key) {
                        <span>{{ sort().direction === 1 ? '↑' : '↓' }}</span>
                      }
                    </button>
                  </th>
                }
                @if (actions().length) {
                  <th scope="col" class="text-end">Actions</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of pageRows(); track row.id) {
                <tr>
                  @for (column of columns(); track column.key) {
                    <td>
                      @if (column.badge) {
                        <app-status-badge [value]="'' + column.value(row)" />
                      } @else {
                        {{ column.value(row) }}
                      }
                    </td>
                  }
                  @if (actions().length) {
                    <td class="text-end text-nowrap">
                      @for (item of actions(); track item.id) {
                        @if (!item.show || item.show(row)) {
                          <button
                            type="button"
                            class="btn-icon"
                            [class.danger]="item.danger"
                            [title]="item.label"
                            [attr.aria-label]="item.label"
                            (click)="action.emit({ id: item.id, row })"
                          >
                            <app-icon [name]="item.icon" [size]="16" />
                          </button>
                        }
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="table-footer">
          <span>{{ rangeText() }}</span>
          <div>
            <button
              type="button"
              class="btn-icon"
              aria-label="Previous page"
              [disabled]="page() === 0"
              (click)="page.set(page() - 1)"
            >
              <app-icon name="chevron-left" [size]="16" />
            </button>
            <span>Page {{ page() + 1 }} of {{ pageCount() }}</span>
            <button
              type="button"
              class="btn-icon"
              aria-label="Next page"
              [disabled]="page() + 1 >= pageCount()"
              (click)="page.set(page() + 1)"
            >
              <app-icon name="chevron-right" [size]="16" />
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: ':host { display: block; }',
})
export class DataTable<T extends { id: string }> {
  readonly rows = input.required<T[]>();
  readonly columns = input.required<Column<T>[]>();
  readonly actions = input<RowAction<T>[]>([]);
  readonly loading = input(false);
  readonly emptyMessage = input('No records yet.');
  /** File name for CSV export; leave empty to hide the button. */
  readonly exportName = input('');
  readonly pageSize = input(10);
  readonly action = output<RowActionEvent<T>>();

  protected readonly term = signal('');
  protected readonly selected = signal<Record<string, string>>({});
  protected readonly sort = signal<{ key: string; direction: 1 | -1 }>({ key: '', direction: 1 });

  protected readonly filters = computed(() =>
    this.columns()
      .filter((c) => c.filter)
      .map((c) => ({
        key: c.key,
        label: c.label,
        options: [...new Set(this.rows().map((r) => String(c.value(r))))]
          .sort()
          .map<Option>((v) => ({ value: v, label: c.badge ? titleCase(v) : v })),
      })),
  );

  protected readonly filtered = computed(() => {
    const term = this.term().trim().toLowerCase();
    const selected = this.selected();
    const columns = this.columns();
    let rows = this.rows().filter(
      (row) =>
        columns.every((c) => !selected[c.key] || String(c.value(row)) === selected[c.key]) &&
        (!term || columns.some((c) => String(c.value(row)).toLowerCase().includes(term))),
    );
    const { key, direction } = this.sort();
    const column = columns.find((c) => c.key === key);
    if (column) {
      const read = column.sortBy ?? column.value;
      rows = [...rows].sort((a, b) => {
        const x = read(a);
        const y = read(b);
        return (
          direction *
          (typeof x === 'number' && typeof y === 'number'
            ? x - y
            : String(x).localeCompare(String(y), undefined, { numeric: true }))
        );
      });
    }
    return rows;
  });

  protected readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.filtered().length / this.pageSize())),
  );
  /** Stays on the current page after edits, but never past the last one. */
  protected readonly page = linkedSignal<number, number>({
    source: this.pageCount,
    computation: (count, previous) => Math.min(previous?.value ?? 0, count - 1),
  });
  protected readonly pageRows = computed(() => {
    const start = this.page() * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });
  protected readonly rangeText = computed(() => {
    const start = this.page() * this.pageSize();
    return `${start + 1}–${start + this.pageRows().length} of ${this.filtered().length}`;
  });

  protected setFilter(key: string, value: string): void {
    this.selected.update((s) => ({ ...s, [key]: value }));
    this.page.set(0);
  }

  protected toggleSort(key: string): void {
    this.sort.update((s) => ({ key, direction: s.key === key && s.direction === 1 ? -1 : 1 }));
  }

  protected ariaSort(key: string): string | null {
    if (this.sort().key !== key) return null;
    return this.sort().direction === 1 ? 'ascending' : 'descending';
  }

  protected export(): void {
    const columns = this.columns();
    downloadCsv(
      this.exportName(),
      columns.map((c) => c.label),
      this.filtered().map((row) => columns.map((c) => c.value(row))),
    );
  }
}
