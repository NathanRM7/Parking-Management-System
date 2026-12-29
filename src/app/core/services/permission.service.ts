import { Injectable, computed, inject } from '@angular/core';
import { Observable, concat, last, of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { DataStore } from '../data/data-store';
import { AppModule, PermissionAction, Role, SessionUser } from '../models';
import { newId } from '../utils';

export type ActionMap = Map<string, Set<PermissionAction>>;

export interface MenuSection {
  title: string;
  items: AppModule[];
}

/**
 * Permission hierarchy: Super Admin -> Admin -> Technician / Customer.
 * A lower level never ends up with more than the level above it holds.
 * The exception is a module that admins cannot be given at all (e.g. the
 * customer booking screens); admins may hand those out freely.
 */
@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly store = inject(DataStore);
  private readonly auth = inject(AuthService);

  private readonly mine = computed<ActionMap>(() => {
    const user = this.auth.user();
    return user ? this.effective(user) : new Map();
  });

  /** Modules the signed-in user can open, grouped for the sidebar. */
  readonly menu = computed<MenuSection[]>(() => {
    const allowed = this.mine();
    const sections: MenuSection[] = [];
    for (const module of this.sortedModules()) {
      if (!allowed.get(module.key)?.has('view')) continue;
      let section = sections.find((s) => s.title === module.section);
      if (!section) sections.push((section = { title: module.section, items: [] }));
      section.items.push(module);
    }
    return sections;
  });

  readonly homePath = computed(() => this.menu()[0]?.items[0]?.path ?? '/no-access');

  private readonly sortedModules = computed(() =>
    [...this.store.select('modules')()].sort((a, b) => a.sortOrder - b.sortOrder),
  );

  can(moduleKey: string, action: PermissionAction = 'view'): boolean {
    return this.mine().get(moduleKey)?.has(action) ?? false;
  }

  /** Effective rights of any user: module key -> allowed actions. */
  effective(user: SessionUser): ActionMap {
    const result: ActionMap = new Map();
    if (user.status !== 'ACTIVE') return result;
    const grants = this.store.select('permissions')();
    const admins =
      user.role === 'TECHNICIAN' || user.role === 'CUSTOMER'
        ? this.store
            .select('users')()
            .filter(
              (u) => u.role === 'ADMIN' && u.status === 'ACTIVE' && u.tenantId === user.tenantId,
            )
        : [];
    const adminRights = admins.map((a) => this.effective(a));

    for (const module of this.store.select('modules')()) {
      if (!module.isActive || !module.roles.includes(user.role)) continue;
      let actions: PermissionAction[] = module.actions;
      if (user.role !== 'SUPER_ADMIN') {
        const grant = grants.find((g) => g.userId === user.id && g.moduleId === module.id);
        actions = module.actions.filter((a) => grant?.actions.includes(a));
        if (user.role !== 'ADMIN' && module.roles.includes('ADMIN')) {
          actions = actions.filter((a) => adminRights.some((r) => r.get(module.key)?.has(a)));
        }
      }
      if (actions.includes('view')) result.set(module.key, new Set(actions));
    }
    return result;
  }

  /** Roles whose permissions the signed-in user may configure. */
  manageableRoles(): Role[] {
    const role = this.auth.user()?.role;
    if (role === 'SUPER_ADMIN') return ['ADMIN'];
    if (role === 'ADMIN') return ['TECHNICIAN', 'CUSTOMER'];
    return [];
  }

  /** Rows of the permission matrix for a target user, with what the grantor may tick. */
  assignable(target: SessionUser): { module: AppModule; allowed: PermissionAction[] }[] {
    const grantor = this.auth.user();
    const mine = this.mine();
    return this.sortedModules()
      .filter((m) => m.isActive && m.roles.includes(target.role))
      .map((module) => {
        const uncapped = grantor?.role === 'SUPER_ADMIN' || !module.roles.includes('ADMIN');
        const allowed = uncapped
          ? module.actions
          : module.actions.filter((a) => mine.get(module.key)?.has(a));
        return { module, allowed };
      })
      .filter((row) => row.allowed.length > 0);
  }

  /** Replaces the grants of one user with the given matrix (module id -> actions). */
  save(target: SessionUser, matrix: Map<string, Set<PermissionAction>>): Observable<unknown> {
    const grantor = this.auth.user();
    const sameTenant = grantor?.role === 'SUPER_ADMIN' || grantor?.tenantId === target.tenantId;
    if (!grantor || !this.manageableRoles().includes(target.role) || !sameTenant) {
      return throwError(() => new Error('You cannot change permissions for this user.'));
    }
    const existing = this.store.select('permissions')();
    const writes: Observable<unknown>[] = [];
    for (const { module, allowed } of this.assignable(target)) {
      const chosen = matrix.get(module.id) ?? new Set<PermissionAction>();
      const actions = chosen.has('view') ? allowed.filter((a) => chosen.has(a)) : [];
      const grant = existing.find((g) => g.userId === target.id && g.moduleId === module.id);
      if (!grant && actions.length) {
        writes.push(
          this.store.create('permissions', {
            id: newId('grt'),
            userId: target.id,
            moduleId: module.id,
            actions,
            grantedBy: grantor.id,
          }),
        );
      } else if (grant && !actions.length) {
        writes.push(this.store.remove('permissions', grant.id));
      } else if (grant && grant.actions.join() !== actions.join()) {
        writes.push(this.store.update('permissions', grant.id, { actions, grantedBy: grantor.id }));
      }
    }
    return writes.length ? concat(...writes).pipe(last()) : of(null);
  }
}
