import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';
import { Icon } from './icon';

/** Rendered as a popover so toasts stay above open dialogs. */
@Component({
  selector: 'app-toast-container',
  imports: [Icon],
  template: `
    <div class="toasts" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast-item" popover="manual" [class]="'toast-' + toast.kind" #el>
          {{ show(el) }}
          <app-icon
            [name]="
              toast.kind === 'success'
                ? 'circle-check'
                : toast.kind === 'error'
                  ? 'circle-alert'
                  : 'info'
            "
          />
          <span>{{ toast.message }}</span>
          <button
            type="button"
            class="btn-icon"
            aria-label="Dismiss"
            (click)="toasts.dismiss(toast.id)"
          >
            <app-icon name="x" [size]="14" />
          </button>
        </div>
      }
    </div>
  `,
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
