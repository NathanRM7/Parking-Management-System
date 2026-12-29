import { Component } from '@angular/core';
import { PageHeader } from '../../../shared/components/basics';
import { GateQueue } from '../gate/gate-queue';

@Component({
  selector: 'app-check-out',
  imports: [PageHeader, GateQueue],
  templateUrl: './check-out.html',
})
export class CheckOut {}
