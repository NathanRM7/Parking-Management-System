import { Pipe, PipeTransform } from '@angular/core';
import { formatDateTime, formatMoney, titleCase } from '../../core/utils';

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform = formatMoney;
}

@Pipe({ name: 'dateTime' })
export class DateTimePipe implements PipeTransform {
  transform = formatDateTime;
}

@Pipe({ name: 'label' })
export class LabelPipe implements PipeTransform {
  transform = titleCase;
}
