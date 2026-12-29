import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';
import { PermissionAction } from '../../core/models';
import { PermissionService } from '../../core/services/permission.service';

/** *appCan="['tenants', 'add']" renders the element only when permitted. */
@Directive({ selector: '[appCan]' })
export class CanDirective {
  readonly appCan = input.required<[string, PermissionAction]>();
  private readonly template = inject(TemplateRef<unknown>);
  private readonly container = inject(ViewContainerRef);
  private readonly permissions = inject(PermissionService);

  constructor() {
    effect(() => {
      const [module, action] = this.appCan();
      const allowed = this.permissions.can(module, action);
      if (allowed && !this.container.length) this.container.createEmbeddedView(this.template);
      else if (!allowed) this.container.clear();
    });
  }
}
