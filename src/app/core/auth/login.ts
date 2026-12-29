import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import users from '../../mock-data/users.json';
import { Icon } from '../../shared/components/icon';
import { ROLE_LABELS, Role } from '../models';
import { AuthService } from './auth.service';

const DEMO_USERNAMES = ['superadmin', 'admin', 'tech', 'customer'];

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, Icon],
  template: `
    <div class="card login-card">
      <div class="brand"><app-icon name="square-parking" [size]="28" /> Smart Parking</div>
      <h1>Sign in</h1>
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="mb-3">
          <label class="form-label" for="username">Username</label>
          <input
            id="username"
            class="form-control"
            formControlName="username"
            autocomplete="username"
          />
        </div>
        <div class="mb-3">
          <label class="form-label" for="password">Password</label>
          <input
            id="password"
            type="password"
            class="form-control"
            formControlName="password"
            autocomplete="current-password"
          />
        </div>
        @if (error()) {
          <div class="alert alert-danger" role="alert">{{ error() }}</div>
        }
        <button type="submit" class="btn btn-primary w-100" [disabled]="busy()">
          {{ busy() ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>

      @if (demo.length) {
        <p class="text-muted small mt-4 mb-2">Demo accounts (fills the form)</p>
        <div class="demo-grid">
          @for (account of demo; track account.username) {
            <button
              type="button"
              class="btn btn-outline-secondary btn-sm"
              (click)="form.setValue({ username: account.username, password: account.password })"
            >
              {{ account.label }}
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly demo = environment.useMockData
    ? users
        .filter((u) => DEMO_USERNAMES.includes(u.username))
        .map((u) => ({
          username: u.username,
          password: u.password,
          label: ROLE_LABELS[u.role as Role],
        }))
    : [];

  protected readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected submit(): void {
    if (this.form.invalid) {
      this.error.set('Enter your username and password.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.auth.login(this.form.getRawValue()).subscribe({
      // "/" resolves to the first module this user may view.
      next: () => void this.router.navigateByUrl('/'),
      error: (error: Error) => {
        this.busy.set(false);
        this.error.set(error.message);
      },
    });
  }
}
