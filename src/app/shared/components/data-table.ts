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
  templateUrl: './data-table.html',
  styleUrl: './data-table.scss',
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
