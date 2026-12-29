import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DataStore } from './core/data/data-store';
import { ToastContainer } from './shared/components/toast-container';
import { ConfirmDialog } from './shared/dialogs/confirm-dialog';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastContainer, ConfirmDialog],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly store = inject(DataStore);
}
