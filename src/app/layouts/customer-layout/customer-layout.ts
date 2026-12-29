import { Component } from '@angular/core';
import { AppShell } from '../app-shell';

@Component({
  selector: 'app-customer-layout',
  imports: [AppShell],
  template: '<app-shell theme="customer" />',
})
export class CustomerLayout {}
