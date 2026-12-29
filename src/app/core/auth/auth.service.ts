import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { DataStore } from '../data/data-store';
import { LoginRequest, LoginResponse, SessionUser } from '../models';
import { AuthGateway } from './auth-gateway';

const SESSION_KEY = 'pms.session';

function restore(): LoginResponse | null {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as LoginResponse | null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly gateway = inject(AuthGateway);
  private readonly store = inject(DataStore);
  private readonly router = inject(Router);
  private readonly session = signal<LoginResponse | null>(restore());

  readonly token = computed(() => this.session()?.token ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);

  /** Prefers the live record so role/status edits apply without logging in again. */
  readonly user = computed<SessionUser | null>(() => {
    const session = this.session();
    if (!session) return null;
    return (
      this.store
        .select('users')()
        .find((u) => u.id === session.user.id) ?? session.user
    );
  });

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.gateway.login(request).pipe(
      tap((response) => {
        this.store.clear();
        localStorage.setItem(SESSION_KEY, JSON.stringify(response));
        this.session.set(response);
      }),
    );
  }

  logout(): void {
    localStorage.removeItem(SESSION_KEY);
    this.session.set(null);
    this.store.clear();
    void this.router.navigateByUrl('/login');
  }
}
