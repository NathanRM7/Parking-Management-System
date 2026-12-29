import { Component } from '@angular/core';
import { PageHeader } from '../../../shared/components/basics';
import { GateQueue } from '../gate/gate-queue';

@Component({
  selector: 'app-check-in',
  imports: [PageHeader, GateQueue],
  template: `
    <app-page-header heading="Check In" subtitle="Today's arrivals" />
    <app-gate-queue mode="in" />
  `,
})
export class CheckIn {}
