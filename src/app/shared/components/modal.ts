import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';
import { Icon } from './icon';

/**
 * Built on <dialog>, which gives focus trapping, Escape handling and correct
 * stacking when one modal opens on top of another.
 */
@Component({
  selector: 'app-modal',
  imports: [Icon],
  templateUrl: './modal.html',
  styleUrl: './modal.scss',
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
