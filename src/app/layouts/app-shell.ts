import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { environment } from '../../environments/environment';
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
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.scss',
})
export class AppShell {
  readonly theme = input<'staff' | 'customer'>('staff');

  protected readonly auth = inject(AuthService);
  protected readonly useMockData = environment.useMockData;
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
