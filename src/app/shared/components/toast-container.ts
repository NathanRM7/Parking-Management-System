import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';
import { Icon } from './icon';

/** Rendered as a popover so toasts stay above open dialogs. */
@Component({
  selector: 'app-toast-container',
  imports: [Icon],
  templateUrl: './toast-container.html',
  styleUrl: './toast-container.scss',
})
export class ToastContainer {
  protected readonly toasts = inject(ToastService);

  protected show(el: HTMLElement): string {
    queueMicrotask(() => {
      if (!el.isConnected || el.matches(':popover-open')) return;
      el.showPopover?.();
      const index = Array.from(el.parentElement!.children).indexOf(el);
      el.style.bottom = `${16 + index * 60}px`;
    });
    return '';
  }
}
