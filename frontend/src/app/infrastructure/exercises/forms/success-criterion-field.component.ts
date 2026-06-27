import { Component, EventEmitter, Output, forwardRef, signal } from '@angular/core'
import {
  ControlValueAccessor,
  FormControl,
  FormsModule,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Editor } from 'primeng/editor'
import { InputNumber } from 'primeng/inputnumber'
import { Select } from 'primeng/select'
import { BpmInputComponent } from '../../shared/bpm-input.component'
import { CriteriaListFieldComponent } from '../../shared/criteria-list-field.component'
import type { CriterionType, SuccessCriterion } from '../../../domain/success-criterion'

function editorValue(html: string | null): string | null {
  if (!html || html === '<p><br></p>') return null
  return html
}

@Component({
  selector: 'app-success-criterion-field',
  standalone: true,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SuccessCriterionFieldComponent),
      multi: true,
    },
  ],
  imports: [
    FormsModule,
    ReactiveFormsModule,
    TranslatePipe,
    Select,
    InputNumber,
    BpmInputComponent,
    Editor,
    CriteriaListFieldComponent,
  ],
  styles: [
    `
      .criterion-row {
        display: flex;
        align-items: flex-end;
        gap: 12px;
      }
      .criterion-type {
        display: flex;
        flex-direction: column;
        gap: 4px;
        flex: 1;
      }
      .criterion-value {
        flex-shrink: 0;
      }
      .criterion-hint {
        margin: 4px 0 0;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        line-height: 1.4;
      }
      @media (max-width: 767px) {
        .criterion-row {
          flex-direction: column;
          align-items: stretch;
        }
        .criterion-value {
          width: 100%;
        }
      }
    `,
  ],
  template: `
    <div class="criterion-row">
      <div class="criterion-type">
        <label for="field-criterion-type">{{ 'exercise.criterion.label' | translate }}</label>
        <p-select
          id="field-criterion-type"
          [options]="criterionTypeOptions"
          [ngModel]="selectedType()"
          (ngModelChange)="onTypeChange($event)"
          optionLabel="label"
          optionValue="value"
        >
          <ng-template #selectedItem let-opt>
            <span>{{ opt.label | translate }}</span>
          </ng-template>
          <ng-template #item let-opt>
            <span>{{ opt.label | translate }}</span>
          </ng-template>
        </p-select>
      </div>

      @if (selectedType() !== 'free' && selectedType() !== 'checklist') {
        <div class="criterion-value">
          @if (selectedType() === 'bpm_target') {
            <app-bpm-input
              inputId="field-criterion-value"
              [ngModel]="numericValue()"
              (ngModelChange)="onValueChange($event)"
            />
          } @else {
            <p-inputnumber
              id="field-criterion-value"
              [ngModel]="numericValue()"
              (ngModelChange)="onValueChange($event)"
              [min]="1"
              [max]="100"
              [step]="1"
              [showButtons]="true"
              buttonLayout="stacked"
              [inputStyle]="{ width: '100px' }"
            />
          }
        </div>
      }
    </div>

    @switch (selectedType()) {
      @case ('free') {
        <p-editor
          id="field-criterion-editor"
          [formControl]="editorControl"
          [style]="{ height: '100px' }"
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
      }
      @case ('bpm_target') {
        <p class="criterion-hint">
          {{ 'exercise.criterion.hint.bpm_target' | translate: { bpm: numericValue() } }}
        </p>
      }
      @case ('repetitions') {
        <p class="criterion-hint">
          {{ 'exercise.criterion.hint.repetitions' | translate: { count: numericValue() } }}
        </p>
      }
      @case ('consecutive_repetitions') {
        <p class="criterion-hint">
          {{
            'exercise.criterion.hint.consecutive_repetitions' | translate: { count: numericValue() }
          }}
        </p>
      }
      @case ('checklist') {
        <div style="margin-top: 12px">
          <app-criteria-list-field
            [ngModel]="checklistItems()"
            (ngModelChange)="onChecklistChange($event)"
          />
        </div>
      }
    }
  `,
})
export class SuccessCriterionFieldComponent implements ControlValueAccessor {
  @Output() readonly touched = new EventEmitter<void>()

  readonly selectedType = signal<CriterionType>('free')
  readonly numericValue = signal<number>(1)
  readonly editorControl = new FormControl<string | null>(null)
  readonly checklistItems = signal<string[]>([''])

  private _onChange: (v: SuccessCriterion) => void = () => {}
  private _onTouched: () => void = () => {}

  readonly criterionTypeOptions = [
    { value: 'free', label: 'exercise.criterion.type.free' },
    { value: 'bpm_target', label: 'exercise.criterion.type.bpm_target' },
    { value: 'repetitions', label: 'exercise.criterion.type.repetitions' },
    {
      value: 'consecutive_repetitions',
      label: 'exercise.criterion.type.consecutive_repetitions',
    },
    { value: 'checklist', label: 'exercise.criterion.type.checklist' },
  ]

  constructor() {
    this.editorControl.valueChanges.subscribe(() => {
      this._onChange(this.buildValue())
      this.touched.emit()
    })
  }

  writeValue(criterion: SuccessCriterion | null): void {
    if (!criterion || criterion.type === 'free') {
      this.selectedType.set('free')
      this.editorControl.setValue(criterion?.content ?? null, { emitEvent: false })
    } else if (criterion.type === 'bpm_target') {
      this.selectedType.set('bpm_target')
      this.numericValue.set(criterion.bpm)
    } else if (criterion.type === 'repetitions' || criterion.type === 'consecutive_repetitions') {
      this.selectedType.set(criterion.type)
      this.numericValue.set(criterion.count)
    } else if (criterion.type === 'checklist') {
      this.selectedType.set('checklist')
      this.checklistItems.set([...criterion.items])
    }
  }

  registerOnChange(fn: (v: SuccessCriterion) => void): void {
    this._onChange = fn
  }

  registerOnTouched(fn: () => void): void {
    this._onTouched = fn
  }

  setDisabledState(disabled: boolean): void {
    if (disabled) {
      this.editorControl.disable()
    } else {
      this.editorControl.enable()
    }
  }

  onTypeChange(type: CriterionType): void {
    this.selectedType.set(type)
    this._onChange(this.buildValue())
    this.touched.emit()
  }

  onValueChange(val: number): void {
    this.numericValue.set(val)
    this._onChange(this.buildValue())
    this.touched.emit()
  }

  onChecklistChange(items: string[]): void {
    this.checklistItems.set(items)
    this._onChange(this.buildValue())
    this.touched.emit()
  }

  private buildValue(): SuccessCriterion {
    const type = this.selectedType()
    if (type === 'free') {
      return { version: 1, type: 'free', content: editorValue(this.editorControl.value) }
    }
    if (type === 'bpm_target') {
      return { version: 1, type: 'bpm_target', bpm: this.numericValue() }
    }
    if (type === 'repetitions') {
      return { version: 1, type: 'repetitions', count: this.numericValue() }
    }
    if (type === 'checklist') {
      return { version: 1, type: 'checklist', items: this.checklistItems() }
    }
    return { version: 1, type: 'consecutive_repetitions', count: this.numericValue() }
  }
}
