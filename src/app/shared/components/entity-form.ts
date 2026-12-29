import { Component, OnInit, input, output, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Dropdown, Option } from './dropdown';
import { Icon } from './icon';

export type FieldValue = string | number | boolean | string[] | null;
export type FormValue = Record<string, FieldValue>;

export interface FieldConfig {
  key: string;
  label: string;
  type:
    | 'text'
    | 'email'
    | 'tel'
    | 'password'
    | 'number'
    | 'textarea'
    | 'select'
    | 'checkboxes'
    | 'toggle';
  required?: boolean;
  min?: number;
  max?: number;
  hint?: string;
  disabled?: boolean;
  full?: boolean;
  options?: (value: FormValue) => Option[];
  /** Hidden fields are excluded from validation. */
  visible?: (value: FormValue) => boolean;
  /** Reset these fields when this one is changed by the user. */
  resets?: string[];
  /** Extra button beside the field, e.g. "New tenant". */
  action?: { label: string; run: () => void };
}

let formCount = 0;

const PHONE = /^\+?[0-9 ()-]{7,15}$/;

const notBlank: ValidatorFn = (control: AbstractControl) =>
  typeof control.value === 'string' && control.value.trim() === '' ? { required: true } : null;

const notEmpty: ValidatorFn = (control: AbstractControl) =>
  Array.isArray(control.value) && !control.value.length ? { required: true } : null;

/** Reactive form generated from field definitions. Used by every CRUD screen. */
@Component({
  selector: 'app-entity-form',
  imports: [ReactiveFormsModule, Dropdown, Icon],
  templateUrl: './entity-form.html',
  styleUrl: './entity-form.scss',
})
export class EntityForm implements OnInit {
  readonly fields = input.required<FieldConfig[]>();
  readonly value = input<object | null>(null);
  readonly readonly = input(false);
  readonly submitLabel = input('Save');
  readonly submitted = output<FormValue>();
  readonly cancelled = output<void>();

  /** Keeps label/input ids unique when one form opens on top of another. */
  protected readonly idPrefix = `f${++formCount}-`;
  protected form = new FormGroup<Record<string, FormControl<FieldValue>>>({});
  protected readonly current = signal<FormValue>({});

  ngOnInit(): void {
    const initial = (this.value() ?? {}) as FormValue;
    for (const field of this.fields()) {
      const empty = field.type === 'checkboxes' ? [] : field.type === 'toggle' ? false : '';
      const control = new FormControl<FieldValue>(
        initial[field.key] ?? empty,
        this.validators(field),
      );
      if (field.disabled || this.readonly()) control.disable();
      this.form.addControl(field.key, control);
    }
    this.current.set(this.form.getRawValue());
    this.form.valueChanges.subscribe(() => this.current.set(this.form.getRawValue()));
  }

  /** Lets the host set values, e.g. after creating a related record. */
  patch(values: FormValue): void {
    this.form.patchValue(values);
  }

  protected error(field: FieldConfig): string | null {
    const control = this.form.controls[field.key];
    if (!control.touched || !control.errors) return null;
    const errors = control.errors;
    if (errors['required']) return `${field.label} is required.`;
    if (errors['email']) return 'Enter a valid email address.';
    if (errors['pattern']) return 'Enter a valid phone number.';
    if (errors['min']) return `Minimum is ${field.min}.`;
    if (errors['max']) return `Maximum is ${field.max}.`;
    return 'Invalid value.';
  }

  protected isChecked(key: string, value: string): boolean {
    return ((this.current()[key] as string[] | null) ?? []).includes(value);
  }

  protected toggle(key: string, value: string): void {
    const list = (this.form.controls[key].value as string[] | null) ?? [];
    this.form.controls[key].setValue(
      list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
    );
    this.form.controls[key].markAsTouched();
  }

  protected reset(field: FieldConfig): void {
    for (const key of field.resets ?? []) {
      const control = this.form.controls[key];
      control.setValue(Array.isArray(control.value) ? [] : '');
    }
  }

  protected submit(): void {
    const value = this.form.getRawValue();
    const invalid = this.fields().filter(
      (f) => (!f.visible || f.visible(value)) && this.form.controls[f.key].invalid,
    );
    if (invalid.length) {
      this.form.markAllAsTouched();
      return;
    }
    const cleaned: FormValue = {};
    for (const field of this.fields()) {
      const raw = value[field.key];
      cleaned[field.key] = typeof raw === 'string' && field.type !== 'password' ? raw.trim() : raw;
    }
    this.submitted.emit(cleaned);
  }

  private validators(field: FieldConfig): ValidatorFn[] {
    const list: ValidatorFn[] = [];
    if (field.required) list.push(Validators.required, notBlank, notEmpty);
    if (field.type === 'email') list.push(Validators.email);
    if (field.type === 'tel') list.push(Validators.pattern(PHONE));
    if (field.min !== undefined) list.push(Validators.min(field.min));
    if (field.max !== undefined) list.push(Validators.max(field.max));
    return list;
  }
}
