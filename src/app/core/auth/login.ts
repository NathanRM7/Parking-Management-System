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
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  // The API seeds the same demo accounts in Development.
  protected readonly demo =
    !environment.production || environment.useMockData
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
