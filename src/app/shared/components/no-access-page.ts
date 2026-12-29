import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PermissionService } from '../../core/services/permission.service';
import { EmptyState } from './basics';

@Component({
  selector: 'app-no-access',
  imports: [EmptyState, RouterLink],
  templateUrl: './no-access-page.html',
})
export class NoAccessPage {
  protected readonly permissions = inject(PermissionService);
  protected readonly auth = inject(AuthService);
}
