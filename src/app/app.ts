import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DataStore } from './core/data/data-store';
import { ToastContainer } from './shared/components/toast-container';
import { ConfirmDialog } from './shared/dialogs/confirm-dialog';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastContainer, ConfirmDialog],
  template: `
    @if (store.loading()) {
      <div class="app-loading">
        <div class="spinner-border text-primary" role="status">
          <span class="visually-hidden">Loading</span>
        </div>
      </div>
    }
    <router-outlet />
    <app-confirm-dialog />
    <app-toast-container />
  `,
})
export class App {
  protected readonly store = inject(DataStore);
}
