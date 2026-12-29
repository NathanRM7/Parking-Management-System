import { Component, computed, input } from '@angular/core';
import { ChartPoint } from './chart-point';

/** Labelled horizontal bars: every value is printed, so colour is never the only cue. */
@Component({
  selector: 'app-bar-list',
  templateUrl: './bar-list.html',
  styleUrl: './bar-list.scss',
})
export class BarList {
  readonly heading = input.required<string>();
  readonly points = input.required<ChartPoint[]>();
  private readonly total = computed(() => this.points().reduce((sum, p) => sum + p.value, 0));

  protected share(value: number): number {
    return this.total() ? Math.round((value / this.total()) * 100) : 0;
  }
}
