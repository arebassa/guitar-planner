import { NgTemplateOutlet } from '@angular/common'
import {
  Component,
  ContentChild,
  EventEmitter,
  forwardRef,
  Input,
  Output,
  TemplateRef,
} from '@angular/core'
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms'

@Component({
  selector: 'p-editor',
  standalone: true,
  imports: [NgTemplateOutlet],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => Editor),
      multi: true,
    },
  ],
  template: `
    <div data-pc-section="toolbar">
      <ng-container *ngTemplateOutlet="headerTemplate ?? null"></ng-container>
    </div>
    <div
      data-pc-section="content"
      class="ql-editor"
      [attr.contenteditable]="!readonly"
      [style.height]="style?.['height']"
      (blur)="handleBlur()"
    >
      <span [innerHTML]="value"></span>
    </div>
  `,
})
export class Editor implements ControlValueAccessor {
  @Input() style: Record<string, string> | null = null
  @Input() readonly = false

  @Output() onBlur = new EventEmitter<void>()

  @ContentChild('header') headerTemplate?: TemplateRef<unknown>

  value: string | null = null

  private propagateChange: (value: string | null) => void = () => undefined
  private propagateTouched: () => void = () => undefined

  writeValue(value: string | null): void {
    this.value = value
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.propagateChange = fn
  }

  registerOnTouched(fn: () => void): void {
    this.propagateTouched = fn
  }

  setDisabledState(disabled: boolean): void {
    this.readonly = disabled
  }

  handleBlur(): void {
    this.propagateTouched()
    this.onBlur.emit()
  }
}
