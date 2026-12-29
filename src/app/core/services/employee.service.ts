import { Injectable, computed, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { DataStore } from '../data/data-store';
import { Employee } from '../models';
import { newId } from '../utils';
import { AccountPayload, UserService } from './user.service';

export type EmployeeProfile = Omit<Employee, 'id' | 'userId'>;

@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private readonly store = inject(DataStore);
  private readonly users = inject(UserService);
  private readonly auth = inject(AuthService);
  readonly employees = this.store.select('employees');

  readonly current = computed(() =>
    this.employees().find((e) => e.userId === this.auth.user()?.id),
  );

  byUserId(userId: string): Employee | undefined {
    return this.employees().find((e) => e.userId === userId);
  }

  create(account: AccountPayload, profile: EmployeeProfile): Observable<Employee> {
    return this.users
      .create(account)
      .pipe(
        switchMap((user) =>
          this.store.create('employees', { ...profile, id: newId('emp'), userId: user.id }),
        ),
      );
  }

  update(id: string, account: AccountPayload, profile: EmployeeProfile): Observable<Employee> {
    const userId = this.employees().find((e) => e.id === id)!.userId;
    return this.users
      .update(userId, account)
      .pipe(switchMap(() => this.store.update('employees', id, profile)));
  }

  delete(id: string): Observable<void> {
    const userId = this.employees().find((e) => e.id === id)!.userId;
    return this.users.delete(userId).pipe(
      switchMap(() => this.store.remove('employees', id)),
      map(() => undefined),
    );
  }
}
