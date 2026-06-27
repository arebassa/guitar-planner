import { Component, computed, forwardRef, signal } from '@angular/core'
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'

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
  imports: [FormsModule, TranslatePipe, Button, InputText],
  styles: [
    `
      .criteria-list-field {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .criteria-item-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .criteria-item-row p-floatlabel {
        flex: 1;
      }

      @media (max-width: 767px) {
        .criteria-item-row :deep(.p-button.add-btn) {
          width: 100%;
          justify-content: center;
        }
      }
    `,
  ],
  template: `
    <div class="criteria-list-field">
      @for (item of items(); track i; let i = $index) {
        <div class="criteria-item-row">
          <input
            pInputText
            [id]="'field-criterion-' + i"
            style="flex: 1; width: 100%"
            [value]="item"
            (input)="updateItem(i, $any($event.target).value)"
            (blur)="onTouched()"
          />
          <p-button
            [text]="true"
            severity="danger"
            icon="pi pi-times"
            [attr.aria-label]="'action.remove' | translate"
            [style.visibility]="canRemove() ? 'visible' : 'hidden'"
            (onClick)="removeItem(i)"
          />
        </div>
      }
      <p-button
        [text]="true"
        icon="pi pi-plus"
        [attr.aria-label]="'exercise.criterion.checklist.add_item' | translate"
        [disabled]="!canAdd()"
        (onClick)="addItem()"
      />
    </div>
  `,
})
export class CriteriaListFieldComponent implements ControlValueAccessor {
  readonly items = signal<string[]>([''])
  readonly canAdd = computed(() => this.items().length < 10)
  readonly canRemove = computed(() => this.items().length > 1)

  onChange: (value: string[]) => void = () => {}
  onTouched: () => void = () => {}

  writeValue(items: string[] | null): void {
    this.items.set(items?.length ? [...items] : [''])
  }

  registerOnChange(fn: (value: string[]) => void): void {
    this.onChange = fn
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn
  }

  updateItem(i: number, value: string): void {
    this.items.update((list) => list.map((v, idx) => (idx === i ? value : v)))
    this.onChange(this.items())
  }

  addItem(): void {
    if (!this.canAdd()) return
    this.items.update((list) => [...list, ''])
    this.onChange(this.items())
    setTimeout(() => {
      document.getElementById('field-criterion-' + (this.items().length - 1))?.focus()
    }, 0)
  }

  removeItem(i: number): void {
    if (!this.canRemove()) return
    this.items.update((list) => list.filter((_, idx) => idx !== i))
    this.onChange(this.items())
  }
}
