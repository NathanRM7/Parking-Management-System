import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';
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
  /** Only the user is kept here; the tokens live in HttpOnly cookies that scripts cannot read. */
  private readonly session = signal<LoginResponse | null>(restore());
  private refreshing: Observable<void> | null = null;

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
        this.remember(response);
      }),
    );
  }

  /** On startup, checks a stored session and gets a fresh XSRF cookie. */
  resume(): Observable<unknown> {
    if (!this.isLoggedIn()) return of(null);
    return this.gateway.current().pipe(
      tap((response) => response && this.remember(response)),
      // A 401 has already been handled by the interceptor; an unreachable API must not block startup.
      catchError(() => of(null)),
    );
  }

  /** Callers share one request, because a refresh token works only once. */
  refresh(): Observable<void> {
    return (this.refreshing ??= this.gateway.refresh().pipe(
      tap((response) => this.remember(response)),
      map(() => undefined),
      finalize(() => (this.refreshing = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    ));
  }

  logout(): void {
    // Revokes the refresh token on the server. Signing out locally does not wait for it.
    this.gateway.logout().subscribe({ error: () => undefined });
    localStorage.removeItem(SESSION_KEY);
    this.session.set(null);
    this.store.clear();
    void this.router.navigateByUrl('/login');
  }

  private remember({ user }: LoginResponse): void {
    const session = { user };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this.session.set(session);
  }
}
