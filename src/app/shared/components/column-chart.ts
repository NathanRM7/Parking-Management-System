import { Component, computed, input, signal } from '@angular/core';
import { ChartPoint } from './chart-point';

/** Single-series column chart with hover tooltip and a table view. */
@Component({
  selector: 'app-column-chart',
  templateUrl: './column-chart.html',
  styleUrl: './column-chart.scss',
})
export class ColumnChart {
  readonly heading = input.required<string>();
  readonly points = input.required<ChartPoint[]>();
  protected readonly table = signal(false);
  protected readonly max = computed(() => Math.max(1, ...this.points().map((p) => p.value)));
}
