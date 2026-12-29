import { Injectable, computed, inject } from '@angular/core';
import { Observable, map, switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { DataStore } from '../data/data-store';
import { Customer } from '../models';
import { newId } from '../utils';
import { AccountPayload, UserService } from './user.service';

export type CustomerProfile = Omit<Customer, 'id' | 'userId'>;

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly store = inject(DataStore);
  private readonly users = inject(UserService);
  private readonly auth = inject(AuthService);
  readonly customers = this.store.select('customers');

  /** Profile of the signed-in user, when they are a customer. */
  readonly current = computed(() =>
    this.customers().find((c) => c.userId === this.auth.user()?.id),
  );

  byId(id: string): Customer | undefined {
    return this.customers().find((c) => c.id === id);
  }

  create(account: AccountPayload, profile: CustomerProfile): Observable<Customer> {
    return this.users
      .create(account)
      .pipe(
        switchMap((user) =>
          this.store.create('customers', { ...profile, id: newId('cus'), userId: user.id }),
        ),
      );
  }

  update(id: string, account: AccountPayload, profile: CustomerProfile): Observable<Customer> {
    const userId = this.byId(id)!.userId;
    return this.users
      .update(userId, account)
      .pipe(switchMap(() => this.store.update('customers', id, profile)));
  }

  delete(id: string): Observable<void> {
    const userId = this.byId(id)!.userId;
    return this.users.delete(userId).pipe(
      switchMap(() => this.store.remove('customers', id)),
      map(() => undefined),
    );
  }
}
