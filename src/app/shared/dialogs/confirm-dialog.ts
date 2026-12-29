import { Component, Injectable, inject, signal } from '@angular/core';
import { Modal } from '../components/modal';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  danger?: boolean;
}

interface ConfirmRequest extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly request = signal<ConfirmRequest | null>(null);

  ask(options: ConfirmOptions): Promise<boolean> {
    return new Promise((resolve) => this.request.set({ ...options, resolve }));
  }

  answer(ok: boolean): void {
    this.request()?.resolve(ok);
    this.request.set(null);
  }
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [Modal],
  template: `
    @if (confirm.request(); as r) {
      <app-modal [heading]="r.title" (closed)="confirm.answer(false)">
        <p>{{ r.message }}</p>
        <div class="form-actions">
          <button type="button" class="btn btn-light" (click)="confirm.answer(false)">
            Cancel
          </button>
          <button
            type="button"
            class="btn"
            [class]="r.danger ? 'btn-danger' : 'btn-primary'"
            (click)="confirm.answer(true)"
          >
            {{ r.confirmText ?? 'Confirm' }}
          </button>
        </div>
      </app-modal>
    }
  `,
})
export class ConfirmDialog {
  protected readonly confirm = inject(ConfirmService);
}
