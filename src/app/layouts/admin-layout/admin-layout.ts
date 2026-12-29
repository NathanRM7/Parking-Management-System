import { Component } from '@angular/core';
import { AppShell } from '../app-shell';

/** Back office: Super Admin, Admin and Technician. */
@Component({
  selector: 'app-admin-layout',
  imports: [AppShell],
  template: '<app-shell theme="staff" />',
})
export class AdminLayout {}
