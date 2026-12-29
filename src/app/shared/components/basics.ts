import { Component, computed, input } from '@angular/core';
import { titleCase } from '../../core/utils';
import { Icon } from './icon';

@Component({
  selector: 'app-page-header',
  template: `
    <div class="page-header">
      <div>
        <h1>{{ heading() }}</h1>
        @if (subtitle()) {
          <p>{{ subtitle() }}</p>
        }
      </div>
      <div class="page-actions"><ng-content /></div>
    </div>
  `,
})
export class PageHeader {
  readonly heading = input.required<string>();
  readonly subtitle = input('');
}

@Component({
  selector: 'app-status-badge',
  template: `<span class="status-badge" [class]="'status-' + value().toLowerCase()">{{
    label()
  }}</span>`,
})
export class StatusBadge {
  readonly value = input.required<string>();
  protected readonly label = computed(() => titleCase(this.value()));
}

@Component({
  selector: 'app-stat-card',
  imports: [Icon],
  template: `
    <div class="card stat-card">
      <span class="stat-icon"><app-icon [name]="icon()" [size]="20" /></span>
      <div>
        <div class="stat-label">{{ label() }}</div>
        <div class="stat-value">{{ value() }}</div>
      </div>
    </div>
  `,
  styles: ':host { display: block; }',
})
export class StatCard {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input('box');
}

@Component({
  selector: 'app-empty-state',
  imports: [Icon],
  template: `
    <div class="empty-state">
      <app-icon [name]="icon()" [size]="32" />
      <p>{{ message() }}</p>
      <ng-content />
    </div>
  `,
})
export class EmptyState {
  readonly message = input.required<string>();
  readonly icon = input('inbox');
}
