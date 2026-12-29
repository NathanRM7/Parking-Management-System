import { Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';

export interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 0;
  readonly toasts = signal<Toast[]>([]);

  success(message: string): void {
    this.push('success', message);
  }

  error(message: string): void {
    this.push('error', message);
  }

  info(message: string): void {
    this.push('info', message);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  /** Runs a mutation and reports the outcome. */
  run<T>(work: Observable<T>, success: string, then?: (result: T) => void): void {
    work.subscribe({
      next: (result) => {
        if (success) this.success(success);
        then?.(result);
      },
      error: (error: Error) => this.error(error.message),
    });
  }

  private push(kind: Toast['kind'], message: string): void {
    const id = ++this.nextId;
    this.toasts.update((list) => [...list, { id, kind, message }]);
    setTimeout(() => this.dismiss(id), kind === 'error' ? 6000 : 3500);
  }
}
