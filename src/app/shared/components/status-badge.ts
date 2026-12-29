import { Component, computed, input } from '@angular/core';
import { titleCase } from '../../core/utils';

@Component({
  selector: 'app-status-badge',
  templateUrl: './status-badge.html',
  styleUrl: './status-badge.scss',
})
export class StatusBadge {
  readonly value = input.required<string>();
  protected readonly label = computed(() => titleCase(this.value()));
}
