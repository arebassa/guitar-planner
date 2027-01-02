import { Component, Input, forwardRef, signal } from '@angular/core'
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms'
import { InputNumber } from 'primeng/inputnumber'

@Component({
  selector: 'app-bpm-input',
  standalone: true,
  imports: [InputNumber, FormsModule],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => BpmInputComponent),
      multi: true,
    },
  ],
  template: `
    <p-inputnumber
      [ngModel]="value()"
      (ngModelChange)="handleChange($event)"
      (onBlur)="onTouched()"
      [showButtons]="true"
      buttonLayout="stacked"
      [step]="5"
      [min]="20"
      [max]="300"
      suffix=" bpm"
      [inputStyle]="{ width: '134px' }"
      [placeholder]="placeholder"
      [disabled]="isDisabled()"
      [inputId]="inputId"
    />
  `,
})
export class BpmInputComponent implements ControlValueAccessor {
  @Input() inputId = ''
  @Input() placeholder = ''

  // Signals: the form writes after an async load, which alone repaints nothing.
  readonly value = signal<number | null>(null)
  readonly isDisabled = signal(false)

  private onChange: (value: number | null) => void = () => {}
  onTouched: () => void = () => {}

  writeValue(value: number | null): void {
    this.value.set(value)
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled)
  }

  handleChange(value: number | null): void {
    this.value.set(value)
    this.onChange(value)
  }
}
