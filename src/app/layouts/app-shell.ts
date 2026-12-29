import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { DataStore } from '../core/data/data-store';
import { ROLE_LABELS } from '../core/models';
import { PermissionService } from '../core/services/permission.service';
import { TenantService } from '../core/services/tenant.service';
import { Icon } from '../shared/components/icon';
import { Modal } from '../shared/components/modal';
import { ConfirmService } from '../shared/dialogs/confirm-dialog';

/** Sidebar + top bar frame. The menu comes entirely from PermissionService. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Modal],
  host: {
    '(document:click)': 'profileOpen.set(false)',
    '(document:keydown.escape)': 'profileOpen.set(false); menuOpen.set(false)',
  },
  template: `
    <div class="shell" [class.menu-open]="menuOpen()" [class]="'theme-' + theme()">
      <aside class="sidebar">
        <div class="brand"><app-icon name="square-parking" [size]="24" /> Smart Parking</div>
        <nav aria-label="Main">
          @for (section of permissions.menu(); track section.title) {
            <div class="nav-section">{{ section.title }}</div>
            @for (item of section.items; track item.id) {
              <a [routerLink]="item.path" routerLinkActive="active" (click)="menuOpen.set(false)">
                <app-icon [name]="item.icon" /> {{ item.name }}
              </a>
            }
          }
        </nav>
      </aside>
      <div class="backdrop" (click)="menuOpen.set(false)"></div>

      <div class="main">
        <header class="topbar">
          <button
            type="button"
            class="btn-icon menu-toggle"
            aria-label="Open menu"
            (click)="menuOpen.set(true)"
          >
            <app-icon name="menu" [size]="22" />
          </button>
          <span class="topbar-title">{{ tenantName() }}</span>
          <div class="profile" (click)="$event.stopPropagation()">
            <button
              type="button"
              class="profile-button"
              [attr.aria-expanded]="profileOpen()"
              (click)="profileOpen.set(!profileOpen())"
            >
              <span class="avatar">{{ initials() }}</span>
              <span class="profile-name">
                {{ auth.user()?.name }}
                <small>{{ roleLabel() }}</small>
              </span>
              <app-icon name="chevron-down" [size]="14" />
            </button>
            @if (profileOpen()) {
              <div class="profile-menu">
                <button type="button" (click)="showProfile.set(true); profileOpen.set(false)">
                  <app-icon name="users" [size]="16" /> My profile
                </button>
                <button type="button" (click)="resetData()">
                  <app-icon name="rotate-ccw" [size]="16" /> Reset demo data
                </button>
                <button type="button" (click)="auth.logout()">
                  <app-icon name="log-out" [size]="16" /> Log out
                </button>
              </div>
            }
          </div>
        </header>
        <main><router-outlet /></main>
      </div>
    </div>

    @if (showProfile() && auth.user(); as user) {
      <app-modal heading="My Profile" (closed)="showProfile.set(false)">
        <dl class="details">
          <dt>Name</dt>
          <dd>{{ user.name }}</dd>
          <dt>Username</dt>
          <dd>{{ user.username }}</dd>
          <dt>Role</dt>
          <dd>{{ roleLabel() }}</dd>
          <dt>Email</dt>
          <dd>{{ user.email }}</dd>
          <dt>Phone</dt>
          <dd>{{ user.phone }}</dd>
          <dt>Tenant</dt>
          <dd>{{ tenantName() }}</dd>
        </dl>
      </app-modal>
    }
  `,
})
export class AppShell {
  readonly theme = input<'staff' | 'customer'>('staff');

  protected readonly auth = inject(AuthService);
  protected readonly permissions = inject(PermissionService);
  private readonly tenants = inject(TenantService);
  private readonly store = inject(DataStore);
  private readonly confirm = inject(ConfirmService);

  protected readonly menuOpen = signal(false);
  protected readonly profileOpen = signal(false);
  protected readonly showProfile = signal(false);

  protected readonly roleLabel = computed(() => {
    const role = this.auth.user()?.role;
    return role ? ROLE_LABELS[role] : '';
  });
  protected readonly tenantName = computed(() => {
    const id = this.auth.user()?.tenantId;
    return id ? this.tenants.nameOf(id) : 'All tenants';
  });
  protected readonly initials = computed(() =>
    (this.auth.user()?.name ?? '')
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase(),
  );

  protected async resetData(): Promise<void> {
    this.profileOpen.set(false);
    const ok = await this.confirm.ask({
      title: 'Reset demo data',
      message: 'All changes are discarded and the sample data is restored. You will be signed out.',
      confirmText: 'Reset',
      danger: true,
    });
    if (!ok) return;
    this.store.resetDemoData();
    this.auth.logout();
  }
}
