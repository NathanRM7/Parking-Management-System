import { Component, input } from '@angular/core';
import { Icon } from './icon';

@Component({
  selector: 'app-empty-state',
  imports: [Icon],
  templateUrl: './empty-state.html',
})
export class EmptyState {
  readonly message = input.required<string>();
  readonly icon = input('inbox');
}
