import { Component, EventEmitter, Input, OnInit, Output, ViewChild, inject } from '@angular/core'
import { FormsModule, NgForm } from '@angular/forms'
import { TranslateService, TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Button } from 'primeng/button'
import { Editor } from 'primeng/editor'
import { Tooltip } from 'primeng/tooltip'
import { ValidationSummaryComponent, ValidationItem } from '../shared/validation-summary.component'
import type { CreateVariationInput, Variation } from '../../domain/variation'

@Component({
  selector: 'app-variation-form',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    InputText,
    InputNumber,
    Button,
    Editor,
    Tooltip,
    ValidationSummaryComponent,
  ],
  styles: [
    `
      .vform {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px 0;
      }
      .vform-title {
        font-size: 1rem;
        font-weight: 600;
        color: var(--text);
        margin: 0 0 4px 0;
      }
      .row2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }
      .form-actions {
        display: flex;
        gap: 8px;
        padding-top: 8px;
      }
    `,
  ],
  template: `
    <form class="vform" (ngSubmit)="submit()">
      <h4 class="vform-title">
        {{ (variationToEdit ? 'variation.edit' : 'variation.add') | translate }}
      </h4>
      <div class="field">
        <label>{{ 'variation.name' | translate }}</label>
        <input pInputText [(ngModel)]="name" name="name" id="field-var-name" required />
      </div>
      <div class="field">
        <label>{{ 'variation.description' | translate }}</label>
        <p-editor [(ngModel)]="description" name="description" [style]="{ height: '110px' }">
          <ng-template #header>
            <span class="ql-formats">
              <button type="button" class="ql-bold"></button>
              <button type="button" class="ql-italic"></button>
              <button type="button" class="ql-underline"></button>
              <button type="button" class="ql-strike"></button>
            </span>
            <span class="ql-formats">
              <select class="ql-color"></select>
              <select class="ql-background"></select>
            </span>
            <span class="ql-formats">
              <select class="ql-header">
                <option value="1"></option>
                <option value="2"></option>
                <option value="3"></option>
                <option selected></option>
              </select>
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
              <button type="button" class="ql-link"></button>
            </span>
            <span class="ql-formats">
              <button type="button" class="ql-clean"></button>
            </span>
          </ng-template>
        </p-editor>
      </div>
      <div class="row2">
        <div class="field">
          <label>{{ 'variation.difficulty' | translate }} (1–5)</label>
          <p-inputnumber
            [(ngModel)]="difficulty"
            name="difficulty"
            [min]="1"
            [max]="5"
            [placeholder]="'variation.inherit' | translate"
          />
        </div>
        <div class="field">
          <label>{{ 'variation.bpm' | translate }}</label>
          <p-inputnumber
            [(ngModel)]="bpm"
            name="bpm"
            [showButtons]="true"
            buttonLayout="horizontal"
            [step]="5"
            [min]="20"
            incrementButtonIcon="pi pi-plus"
            decrementButtonIcon="pi pi-minus"
            [placeholder]="'variation.inherit' | translate"
          />
        </div>
      </div>
      <div class="row2">
        <div class="field">
          <label>{{ 'variation.key' | translate }}</label>
          <input pInputText [(ngModel)]="key" name="key" />
        </div>
        <div class="field">
          <label>{{ 'variation.pattern' | translate }}</label>
          <input pInputText [(ngModel)]="pattern" name="pattern" />
        </div>
      </div>
      <div class="field">
        <label>{{ 'variation.fingering' | translate }}</label>
        <input pInputText [(ngModel)]="fingering" name="fingering" />
      </div>
      <div class="field">
        <label>{{ 'variation.notes' | translate }}</label>
        <p-editor [(ngModel)]="notes" name="notes" [style]="{ height: '110px' }">
          <ng-template #header>
            <span class="ql-formats">
              <button type="button" class="ql-bold"></button>
              <button type="button" class="ql-italic"></button>
              <button type="button" class="ql-underline"></button>
              <button type="button" class="ql-strike"></button>
            </span>
            <span class="ql-formats">
              <select class="ql-color"></select>
              <select class="ql-background"></select>
            </span>
            <span class="ql-formats">
              <select class="ql-header">
                <option value="1"></option>
                <option value="2"></option>
                <option value="3"></option>
                <option selected></option>
              </select>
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
              <button type="button" class="ql-link"></button>
            </span>
            <span class="ql-formats">
              <button type="button" class="ql-clean"></button>
            </span>
          </ng-template>
        </p-editor>
      </div>
      <app-validation-summary [items]="pendingValidations" />
      <div class="form-actions">
        <span [pTooltip]="firstValidationMsg" tooltipPosition="top">
          <p-button
            type="submit"
            [label]="'variation.save' | translate"
            [disabled]="!name.trim()"
          />
        </span>
        <p-button
          type="button"
          [label]="'variation.cancel' | translate"
          severity="secondary"
          [outlined]="true"
          (onClick)="cancelled.emit()"
        />
      </div>
    </form>
  `,
})
export class VariationFormComponent implements OnInit {
  @Input() variationToEdit: Variation | null = null
  @Output() saved = new EventEmitter<CreateVariationInput>()
  @Output() cancelled = new EventEmitter<void>()

  @ViewChild(NgForm) protected ngForm?: NgForm
  private readonly t = inject(TranslateService)

  get pendingValidations(): ValidationItem[] {
    const shouldShow = (this.ngForm?.dirty ?? false) || !!this.variationToEdit
    if (!shouldShow) return []
    const items: ValidationItem[] = []
    if (!this.name.trim())
      items.push({ key: 'validation.variation.name_required', fieldId: 'field-var-name' })
    return items
  }

  get firstValidationMsg(): string | undefined {
    const key = this.pendingValidations[0]?.key
    return key ? this.t.instant(key) : undefined
  }

  name = ''
  description = ''
  difficulty: number | null = null
  bpm: number | null = null
  key = ''
  pattern = ''
  fingering = ''
  notes = ''

  ngOnInit(): void {
    if (this.variationToEdit) {
      const v = this.variationToEdit
      this.name = v.name
      this.description = v.description ?? ''
      this.difficulty = v.difficulty
      this.bpm = v.bpm
      this.key = v.key ?? ''
      this.pattern = v.pattern ?? ''
      this.fingering = v.fingering ?? ''
      this.notes = v.notes ?? ''
    }
  }

  submit(): void {
    if (!this.name.trim()) return
    this.saved.emit({
      name: this.name.trim(),
      description: this.editorValue(this.description),
      difficulty: this.difficulty,
      bpm: this.bpm,
      key: this.key || null,
      pattern: this.pattern || null,
      fingering: this.fingering || null,
      notes: this.editorValue(this.notes),
    })
    if (!this.variationToEdit) this.reset()
  }

  private editorValue(html: string): string | null {
    if (!html || html === '<p><br></p>') return null
    return html
  }

  private reset(): void {
    this.name = ''
    this.description = ''
    this.difficulty = null
    this.bpm = null
    this.key = ''
    this.pattern = ''
    this.fingering = ''
    this.notes = ''
  }
}
