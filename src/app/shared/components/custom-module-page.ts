import { Component, computed, inject, input } from '@angular/core';
import { ModuleService } from '../../core/services/module.service';
import { EmptyState, PageHeader } from './basics';

/** Landing page for modules created at runtime, which have no feature screen yet. */
@Component({
  selector: 'app-custom-module',
  imports: [PageHeader, EmptyState],
  templateUrl: './custom-module-page.html',
})
export class CustomModulePage {
  readonly moduleKey = input.required<string>();
  private readonly modules = inject(ModuleService);
  protected readonly module = computed(() => this.modules.byKey(this.moduleKey()));
}
