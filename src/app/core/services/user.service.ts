import { Injectable, inject } from '@angular/core';
import { Observable, concat, last, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { DataStore } from '../data/data-store';
import { ActiveStatus, User } from '../models';
import { newId } from '../utils';

export type AccountPayload = Omit<User, 'id'>;

/** Login accounts. Employee and customer profiles hang off these. */
@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly store = inject(DataStore);
  private readonly auth = inject(AuthService);
  readonly users = this.store.select('users');

  byId(id: string): User | undefined {
    return this.users().find((u) => u.id === id);
  }

  nameOf(id: string): string {
    return this.byId(id)?.name ?? '—';
  }

  create(payload: AccountPayload): Observable<User> {
    if (!payload.password) return throwError(() => new Error('A password is required.'));
    if (this.usernameTaken(payload.username)) return this.duplicate(payload.username);
    return this.store.create('users', { ...payload, id: newId('usr') });
  }

  /** An empty password keeps the current one. */
  update(id: string, payload: AccountPayload): Observable<User> {
    if (this.usernameTaken(payload.username, id)) return this.duplicate(payload.username);
    const { password, ...rest } = payload;
    return this.store.update('users', id, password ? payload : rest);
  }

  setStatus(id: string, status: ActiveStatus): Observable<User> {
    if (id === this.auth.user()?.id) {
      return throwError(() => new Error('You cannot deactivate your own account.'));
    }
    return this.store.update('users', id, { status });
  }

  /** Removes the account together with its permission grants. */
  delete(id: string): Observable<unknown> {
    if (id === this.auth.user()?.id) {
      return throwError(() => new Error('You cannot delete your own account.'));
    }
    const grants = this.store
      .select('permissions')()
      .filter((g) => g.userId === id);
    return concat(
      ...grants.map((g) => this.store.remove('permissions', g.id)),
      this.store.remove('users', id),
    ).pipe(last());
  }

  usernameTaken(username: string, exceptId?: string): boolean {
    const wanted = username.trim().toLowerCase();
    return this.users().some((u) => u.id !== exceptId && u.username.toLowerCase() === wanted);
  }

  private duplicate(username: string): Observable<never> {
    return throwError(() => new Error(`Username "${username}" is already taken.`));
  }
}
