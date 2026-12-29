import { Component, computed, input, signal } from '@angular/core';

export interface ChartPoint {
  label: string;
  value: number;
  color?: string;
}

/** Single-series column chart with hover tooltip and a table view. */
@Component({
  selector: 'app-column-chart',
  template: `
    <div class="card chart-card">
      <div class="chart-head">
        <h3>{{ heading() }}</h3>
        <button type="button" class="btn btn-link btn-sm" (click)="table.set(!table())">
          {{ table() ? 'Show chart' : 'Show table' }}
        </button>
      </div>
      @if (table()) {
        <table class="table table-sm mb-0">
          <tbody>
            @for (p of points(); track p.label) {
              <tr>
                <th scope="row">{{ p.label }}</th>
                <td class="text-end">{{ p.value }}</td>
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <div class="columns">
          @for (p of points(); track p.label) {
            <div class="column" tabindex="0" [attr.aria-label]="p.label + ': ' + p.value">
              <span class="tip">{{ p.label }}: {{ p.value }}</span>
              <div class="plot">
                @if (p.value === max() || $last) {
                  <span class="value">{{ p.value }}</span>
                }
                <div class="bar" [style.height.%]="(p.value / max()) * 85"></div>
              </div>
              <span class="axis">{{ p.label }}</span>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: ':host { display: block; }',
})
export class ColumnChart {
  readonly heading = input.required<string>();
  readonly points = input.required<ChartPoint[]>();
  protected readonly table = signal(false);
  protected readonly max = computed(() => Math.max(1, ...this.points().map((p) => p.value)));
}

/** Labelled horizontal bars: every value is printed, so colour is never the only cue. */
@Component({
  selector: 'app-bar-list',
  template: `
    <div class="card chart-card">
      <div class="chart-head">
        <h3>{{ heading() }}</h3>
      </div>
      @for (p of points(); track p.label) {
        <div class="bar-row" [title]="p.label + ': ' + p.value + ' (' + share(p.value) + '%)'">
          <span class="bar-label">{{ p.label }}</span>
          <span class="bar-track">
            <span
              class="bar-fill"
              [style.width.%]="share(p.value)"
              [style.background]="p.color ?? '#257de0'"
            ></span>
          </span>
          <span class="bar-value">{{ p.value }}</span>
        </div>
      }
    </div>
  `,
  styles: ':host { display: block; }',
})
export class BarList {
  readonly heading = input.required<string>();
  readonly points = input.required<ChartPoint[]>();
  private readonly total = computed(() => this.points().reduce((sum, p) => sum + p.value, 0));

  protected share(value: number): number {
    return this.total() ? Math.round((value / this.total()) * 100) : 0;
  }
}
