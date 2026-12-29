import { Component } from '@angular/core';
import { PageHeader } from '../../../shared/components/basics';
import { GateQueue } from '../gate/gate-queue';

@Component({
  selector: 'app-check-in',
  imports: [PageHeader, GateQueue],
  templateUrl: './check-in.html',
})
export class CheckIn {}
