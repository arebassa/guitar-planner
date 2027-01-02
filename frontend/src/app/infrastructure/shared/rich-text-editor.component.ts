import { Component, forwardRef, Input, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms'
import { Editor } from 'primeng/editor'

@Component({
  selector: 'app-rich-text-editor',
  standalone: true,
  imports: [FormsModule, Editor],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RichTextEditorComponent),
      multi: true,
    },
  ],
  template: `
    <p-editor
      [ngModel]="value()"
      [style]="{ height }"
      [readonly]="isDisabled() || readonly"
      (ngModelChange)="onValueChange($event)"
      (onBlur)="onTouched()"
    >
      <ng-template #header>
        <span class="ql-formats">
          <select class="ql-header">
            <option value="1"></option>
            <option value="2"></option>
            <option value="3"></option>
            <option selected></option>
          </select>
        </span>
        <span class="ql-formats">
          <button type="button" class="ql-bold"></button>
          <button type="button" class="ql-italic"></button>
          <button type="button" class="ql-underline"></button>
          <button type="button" class="ql-strike"></button>
        </span>
        <span class="ql-formats">
          <button type="button" class="ql-list" value="ordered"></button>
          <button type="button" class="ql-list" value="bullet"></button>
          <button type="button" class="ql-indent" value="-1"></button>
          <button type="button" class="ql-indent" value="+1"></button>
        </span>
        <span class="ql-formats">
          <button type="button" class="ql-blockquote"></button>
          <button type="button" class="ql-code-block"></button>
        </span>
        <span class="ql-formats">
          <select class="ql-align"></select>
        </span>
        <span class="ql-formats">
          <select class="ql-color"></select>
          <select class="ql-background"></select>
        </span>
        <span class="ql-formats">
          <button type="button" class="ql-link"></button>
          <button type="button" class="ql-image"></button>
        </span>
        <span class="ql-formats">
          <button type="button" class="ql-clean"></button>
        </span>
      </ng-template>
    </p-editor>
  `,
})
export class RichTextEditorComponent implements ControlValueAccessor {
  @Input() height = '160px'
  @Input() readonly = false

  // Signals: the form writes after an async load, which alone repaints nothing.
  readonly value = signal<string | null>(null)
  readonly isDisabled = signal(false)

  private propagateChange: (value: string | null) => void = () => undefined
  protected onTouched: () => void = () => undefined

  writeValue(value: string | null): void {
    this.value.set(value)
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.propagateChange = fn
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn
  }

  setDisabledState(disabled: boolean): void {
    this.isDisabled.set(disabled)
  }

  onValueChange(value: string | null): void {
    this.value.set(value)
    this.propagateChange(value)
  }
}
