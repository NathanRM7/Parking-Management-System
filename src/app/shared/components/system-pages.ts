import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ModuleService } from '../../core/services/module.service';
import { PermissionService } from '../../core/services/permission.service';
import { EmptyState, PageHeader } from './basics';

/** Landing page for modules created at runtime, which have no feature screen yet. */
@Component({
  selector: 'app-custom-module',
  imports: [PageHeader, EmptyState],
  template: `
    <app-page-header
      [heading]="module()?.name ?? 'Module'"
      [subtitle]="module()?.description ?? ''"
    />
    <app-empty-state
      message="This module is registered, but its screen has not been built yet."
      icon="blocks"
    />
  `,
})
export class CustomModulePage {
  readonly moduleKey = input.required<string>();
  private readonly modules = inject(ModuleService);
  protected readonly module = computed(() => this.modules.byKey(this.moduleKey()));
}

@Component({
  selector: 'app-no-access',
  imports: [EmptyState, RouterLink],
  template: `
    <app-empty-state
      message="You don't have access to this page. Ask your administrator to assign the module."
      icon="shield-check"
    >
      <div class="d-flex gap-2 justify-content-center">
        @if (permissions.menu().length) {
          <a class="btn btn-primary" [routerLink]="permissions.homePath()">Go to my home page</a>
        }
        <button type="button" class="btn btn-outline-secondary" (click)="auth.logout()">
          Log out
        </button>
      </div>
    </app-empty-state>
  `,
})
export class NoAccessPage {
  protected readonly permissions = inject(PermissionService);
  protected readonly auth = inject(AuthService);
}
