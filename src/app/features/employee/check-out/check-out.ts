import { Component } from '@angular/core';
import { PageHeader } from '../../../shared/components/basics';
import { GateQueue } from '../gate/gate-queue';

@Component({
  selector: 'app-check-out',
  imports: [PageHeader, GateQueue],
  template: `
    <app-page-header heading="Check Out" subtitle="Vehicles currently inside" />
    <app-gate-queue mode="out" />
  `,
})
export class CheckOut {}
