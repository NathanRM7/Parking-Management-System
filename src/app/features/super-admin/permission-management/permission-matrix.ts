import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { AppModule, PERMISSION_ACTIONS, PermissionAction, ROLE_LABELS } from '../../../core/models';
import { PermissionService } from '../../../core/services/permission.service';
import { ToastService } from '../../../core/services/toast.service';
import { UserService } from '../../../core/services/user.service';
import { titleCase } from '../../../core/utils';
import { EmptyState, PageHeader } from '../../../shared/components/basics';
import { Dropdown } from '../../../shared/components/dropdown';

type Matrix = Map<string, Set<PermissionAction>>;

@Component({
  selector: 'app-permission-matrix',
  imports: [PageHeader, Dropdown, EmptyState],
  template: `
    <app-page-header
      heading="Permissions"
      [subtitle]="
        isSuperAdmin()
          ? 'Assign modules to Admin users'
          : 'Assign your modules to technicians and customers'
      "
    />

    <div class="card card-body mb-3">
      <label class="form-label" for="perm-user">User</label>
      <app-dropdown
        inputId="perm-user"
        class="d-block dropdown-narrow"
        placeholder="Select a user…"
        [options]="userOptions()"
        [value]="userId()"
        (selected)="userId.set($event)"
      />
    </div>

    @if (target(); as user) {
      <div class="card">
        <div class="table-responsive">
          <table class="table align-middle mb-0 matrix">
            <thead>
              <tr>
                <th scope="col">Module</th>
                @for (action of actions; track action) {
                  <th scope="col" class="text-center">{{ label(action) }}</th>
                }
                <th scope="col" class="text-center">All</th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.module.id) {
                <tr>
                  <th scope="row">
                    {{ row.module.name }} <small class="text-muted">{{ row.module.section }}</small>
                  </th>
                  @for (action of actions; track action) {
                    <td class="text-center">
                      @if (row.allowed.includes(action)) {
                        <input
                          type="checkbox"
                          class="form-check-input"
                          [attr.aria-label]="label(action) + ' ' + row.module.name"
                          [checked]="has(row.module, action)"
                          [disabled]="!canEdit()"
                          (change)="toggle(row.module, action, row.allowed)"
                        />
                      } @else {
                        <span class="text-muted" title="Not applicable">–</span>
                      }
                    </td>
                  }
                  <td class="text-center">
                    <input
                      type="checkbox"
                      class="form-check-input"
                      [attr.aria-label]="'All permissions for ' + row.module.name"
                      [checked]="hasAll(row.module, row.allowed)"
                      [disabled]="!canEdit()"
                      (change)="toggleAll(row.module, row.allowed)"
                    />
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td [attr.colspan]="actions.length + 2">
                    No modules can be assigned to this user.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (canEdit()) {
          <div class="card-footer form-actions">
            <span class="me-auto text-muted small"
              >Unticking View removes the module from their menu.</span
            >
            <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="save()">
              Save Permissions
            </button>
          </div>
        }
      </div>
    } @else {
      <app-empty-state message="Choose a user to see their permission matrix." icon="key-round" />
    }
  `,
})
export class PermissionMatrix {
  private readonly permissions = inject(PermissionService);
  private readonly users = inject(UserService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly actions = PERMISSION_ACTIONS;
  protected readonly label = titleCase;
  /** Optional ?user= query parameter, to open a user directly. */
  readonly user = input<string>();
  protected readonly userId = linkedSignal(() => this.user() ?? '');
  protected readonly saving = linkedSignal(() => (this.userId(), false));
  protected readonly isSuperAdmin = computed(() => this.auth.user()?.role === 'SUPER_ADMIN');
  protected readonly canEdit = computed(() => this.permissions.can('permissions', 'edit'));

  private readonly targets = computed(() => {
    const roles = this.permissions.manageableRoles();
    const me = this.auth.user();
    return this.users
      .users()
      .filter(
        (u) =>
          roles.includes(u.role) && (me?.role === 'SUPER_ADMIN' || u.tenantId === me?.tenantId),
      );
  });

  protected readonly userOptions = computed(() =>
    this.targets().map((u) => ({ value: u.id, label: `${u.name} — ${ROLE_LABELS[u.role]}` })),
  );
  protected readonly target = computed(() => this.targets().find((u) => u.id === this.userId()));
  protected readonly rows = computed(() => {
    const user = this.target();
    return user ? this.permissions.assignable(user) : [];
  });

  /** Editable copy of the selected user's effective rights. */
  private readonly matrix = linkedSignal<Matrix>(() => {
    const user = this.target();
    const matrix: Matrix = new Map();
    if (!user) return matrix;
    // Inactive users have no effective rights, but their grants must stay editable.
    const rights = this.permissions.effective({ ...user, status: 'ACTIVE' });
    for (const { module } of this.permissions.assignable(user)) {
      matrix.set(module.id, new Set(rights.get(module.key)));
    }
    return matrix;
  });

  protected has(module: AppModule, action: PermissionAction): boolean {
    return this.matrix().get(module.id)?.has(action) ?? false;
  }

  protected hasAll(module: AppModule, allowed: PermissionAction[]): boolean {
    return allowed.every((a) => this.has(module, a));
  }

  protected toggle(module: AppModule, action: PermissionAction, allowed: PermissionAction[]): void {
    const next = new Set(this.matrix().get(module.id));
    if (next.has(action)) {
      next.delete(action);
      if (action === 'view') next.clear();
    } else {
      next.add(action);
      if (allowed.includes('view')) next.add('view');
    }
    this.set(module, next);
  }

  protected toggleAll(module: AppModule, allowed: PermissionAction[]): void {
    this.set(module, new Set(this.hasAll(module, allowed) ? [] : allowed));
  }

  protected save(): void {
    const user = this.target();
    if (!user) return;
    this.saving.set(true);
    this.permissions.save(user, this.matrix()).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(`Permissions saved for ${user.name}.`);
      },
      error: (error: Error) => {
        this.saving.set(false);
        this.toast.error(error.message);
      },
    });
  }

  private set(module: AppModule, actions: Set<PermissionAction>): void {
    this.matrix.update((m) => new Map(m).set(module.id, actions));
  }
}
