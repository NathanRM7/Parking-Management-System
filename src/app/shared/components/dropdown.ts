import { Component, forwardRef, input, model, output, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface Option {
  value: string;
  label: string;
}

/** Select box usable with reactive forms or with [value] / (selected). */
@Component({
  selector: 'app-dropdown',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Dropdown), multi: true }],
  template: `
    <select
      class="form-select"
      [id]="inputId()"
      [class.is-invalid]="invalid()"
      [disabled]="disabled()"
      [attr.aria-label]="label() || null"
      (change)="pick($event)"
      (blur)="onTouched()"
    >
      @if (placeholder(); as text) {
        <option value="" [selected]="!value()">{{ text }}</option>
      }
      @for (option of options(); track option.value) {
        <option [value]="option.value" [selected]="option.value === value()">
          {{ option.label }}
        </option>
      }
    </select>
  `,
})
export class Dropdown implements ControlValueAccessor {
  readonly options = input.required<Option[]>();
  readonly placeholder = input('');
  readonly inputId = input('');
  readonly label = input('');
  readonly invalid = input(false);
  readonly value = model('');
  /** Fires only on user choice. */
  readonly selected = output<string>();
  protected readonly disabled = signal(false);

  private onChange: (value: string) => void = () => {};
  protected onTouched: () => void = () => {};

  protected pick(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.value.set(value);
    this.onChange(value);
    this.selected.emit(value);
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }
}
