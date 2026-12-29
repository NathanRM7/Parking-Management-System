import { titleCase } from '../../core/utils';
import { FieldConfig } from './entity-form';
import { Option } from './dropdown';

export const enumOptions = (values: readonly string[]): Option[] =>
  values.map((value) => ({ value, label: titleCase(value) }));

export const namedOptions = (items: { id: string; name: string }[]): Option[] =>
  items.map((item) => ({ value: item.id, label: item.name }));

export const statusField: FieldConfig = {
  key: 'status',
  label: 'Status',
  type: 'select',
  required: true,
  options: () => enumOptions(['ACTIVE', 'INACTIVE']),
};
