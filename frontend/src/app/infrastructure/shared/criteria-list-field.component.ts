import { Component, OnInit, computed, forwardRef, inject, signal } from '@angular/core'
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { ChecklistTemplateService } from '../../application/checklist-template.service'
import { ChecklistTemplatePickerComponent } from './checklist-template-picker.component'

const MAX_ITEMS = 10

@Component({
  selector: 'app-criteria-list-field',
  standalone: true,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CriteriaListFieldComponent),
      multi: true,
    },
  ],
  imports: [FormsModule, TranslatePipe, Button, InputText, ChecklistTemplatePickerComponent],
  styles: [
    `
      .criteria-list-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .criteria-item-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .criteria-item-row input {
        flex: 1;
        width: 100%;
      }

      .criteria-item-row--ghost input {
        border-style: dashed;
        opacity: 0.5;
        transition: opacity 0.15s;
      }

      .criteria-item-row--ghost input:focus {
        border-style: solid;
        opacity: 1;
      }
    `,
  ],
  template: `
    <div class="criteria-list-field">
      @for (item of items(); track i; let i = $index) {
        <div class="criteria-item-row" [class.criteria-item-row--ghost]="isGhost(i)">
          <input
            pInputText
            [id]="'field-criterion-' + i"
            [value]="item"
            [disabled]="disabled"
            [placeholder]="
              isGhost(i) ? ('exercise.criterion.checklist.add_placeholder' | translate) : ''
            "
            (input)="updateItem(i, $any($event.target).value)"
            (keydown.enter)="onEnterKey($event, i)"
            (blur)="onTouched()"
          />
          @if (!isGhost(i)) {
            <p-button
              [text]="true"
              severity="danger"
              icon="pi pi-times"
              [disabled]="disabled"
              [attr.aria-label]="'action.remove' | translate"
              (onClick)="removeItem(i)"
            />
          }
        </div>
      }

      @if (hasTemplates()) {
        <p-button
          [text]="true"
          severity="secondary"
          icon="pi pi-download"
          [label]="'exercise.criterion.checklist.import_template' | translate"
          [disabled]="disabled"
          (onClick)="showPicker.set(true)"
        />
      }

      <app-checklist-template-picker
        [visible]="showPicker()"
        (visibleChange)="showPicker.set($event)"
        (imported)="onTemplateImported($event)"
      />
    </div>
  `,
})
export class CriteriaListFieldComponent implements ControlValueAccessor, OnInit {
  private readonly templateService = inject(ChecklistTemplateService)

  readonly items = signal<string[]>([''])
  readonly showPicker = signal(false)
  readonly hasTemplates = signal(false)
  disabled = false

  readonly confirmedCount = computed(() => this.items().length - 1)

  onChange: (value: string[]) => void = () => {}
  onTouched: () => void = () => {}

  async ngOnInit(): Promise<void> {
    try {
      const templates = await this.templateService.getAll()
      this.hasTemplates.set(templates.length > 0)
    } catch {
      // silently ignore — button stays hidden
    }
  }

  isGhost(i: number): boolean {
    return i === this.items().length - 1
  }

  writeValue(items: string[] | null): void {
    this.items.set([...(items?.length ? items : []), ''])
  }

  registerOnChange(fn: (value: string[]) => void): void {
    this.onChange = fn
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled
  }

  updateItem(i: number, value: string): void {
    if (this.disabled) return
    this.items.update((list) => list.map((v, idx) => (idx === i ? value : v)))

    if (this.isGhost(i) && value.length > 0 && this.confirmedCount() < MAX_ITEMS) {
      this.items.update((list) => [...list, ''])
    }

    this.onChange(this.outputValue())
  }

  removeItem(i: number): void {
    if (this.disabled) return
    this.items.update((list) => list.filter((_, idx) => idx !== i))
    this.onChange(this.outputValue())
  }

  onTemplateImported(items: string[]): void {
    if (this.disabled) return
    this.items.set([...items, ''])
    this.onChange(this.outputValue())
  }

  onEnterKey(event: Event, i: number): void {
    if (this.disabled) return
    event.preventDefault()
    const value = (event.target as HTMLInputElement).value.trim()
    if (!value) return
    const next = document.getElementById(`field-criterion-${i + 1}`) as HTMLInputElement | null
    next?.focus()
  }

  private outputValue(): string[] {
    return this.items().slice(0, -1)
  }
}
