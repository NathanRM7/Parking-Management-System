import { AccountPayload } from '../../core/services/user.service';
import { Role } from '../../core/models';
import { FieldConfig, FormValue } from './entity-form';
import { statusField } from './form-options';

/** Login fields shared by admin, employee and customer forms. */
export function accountFields(isNew: boolean): FieldConfig[] {
  return [
    { key: 'name', label: 'Full Name', type: 'text', required: true },
    { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'phone', label: 'Phone Number', type: 'tel', required: true },
    { key: 'username', label: 'Username', type: 'text', required: true },
    {
      key: 'password',
      label: 'Password',
      type: 'password',
      required: isNew,
      hint: isNew ? undefined : 'Leave blank to keep the current password.',
    },
    statusField,
  ];
}

export function toAccount(value: FormValue, role: Role, tenantId: string): AccountPayload {
  return {
    name: String(value['name']),
    email: String(value['email']),
    phone: String(value['phone']),
    username: String(value['username']),
    password: String(value['password'] ?? ''),
    status: value['status'] === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    role,
    tenantId,
  };
}
