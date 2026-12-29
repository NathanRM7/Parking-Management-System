import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';
import { Icon } from './icon';

/**
 * Built on <dialog>, which gives focus trapping, Escape handling and correct
 * stacking when one modal opens on top of another.
 */
@Component({
  selector: 'app-modal',
  imports: [Icon],
  template: `
    <dialog #dialog [class.wide]="wide()" [attr.aria-label]="heading()" (cancel)="cancel($event)">
      <header>
        <h2>{{ heading() }}</h2>
        <button type="button" class="btn-icon" aria-label="Close" (click)="closed.emit()">
          <app-icon name="x" />
        </button>
      </header>
      <div class="body"><ng-content /></div>
    </dialog>
  `,
})
export class Modal {
  readonly heading = input.required<string>();
  readonly wide = input(false);
  readonly closed = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal?.());
  }

  protected cancel(event: Event): void {
    event.preventDefault();
    this.closed.emit();
  }
}
