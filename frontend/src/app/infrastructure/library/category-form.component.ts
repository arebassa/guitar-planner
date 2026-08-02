import { Component, EventEmitter, Input, Output, ViewChild, inject } from '@angular/core'
import { FormsModule, NgForm } from '@angular/forms'
import { TranslateService, TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { Select } from 'primeng/select'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { ValidationSummaryComponent, ValidationItem } from '../shared/validation-summary.component'
import type { CategoryTreeNode, CategoryType } from '../../domain/category'

interface SelectOption {
  value: string
  labelKey: string
}

@Component({
  selector: 'app-category-form',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    InputText,
    Select,
    Button,
    Tooltip,
    ValidationSummaryComponent,
  ],
  styles: [
    `
      .form-card {
        margin-bottom: 24px;
      }
      .form-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--text);
        margin: 0 0 16px 0;
      }
      .fields {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .form-actions {
        display: flex;
        gap: 8px;
        margin-top: 20px;
      }
    `,
  ],
  template: `
    <div class="card form-card">
      <h3 class="form-title">
        {{ (categoryToEdit ? 'category.edit_title' : 'category.new_title') | translate }}
      </h3>
      <form (ngSubmit)="submit()">
        <div class="fields">
          <div class="field">
            <label>{{ 'category.name' | translate }}</label>
            <input
              pInputText
              [(ngModel)]="name"
              name="name"
              id="field-cat-name"
              required
              style="width:100%"
            />
          </div>
          <div class="field">
            <label>{{ 'category.type' | translate }}</label>
            <p-select [(ngModel)]="type" name="type" [options]="typeOptions" optionValue="value">
              <ng-template #selectedItem let-opt>{{ opt.labelKey | translate }}</ng-template>
              <ng-template #item let-opt>{{ opt.labelKey | translate }}</ng-template>
            </p-select>
          </div>
          @if (!categoryToEdit) {
            <div class="field">
              <label>{{ 'category.parent' | translate }}</label>
              <p-select
                [(ngModel)]="parentId"
                name="parentId"
                [options]="parentOptions"
                optionValue="value"
              >
                <ng-template #selectedItem let-opt>{{ opt.label }}</ng-template>
                <ng-template #item let-opt>{{ opt.label }}</ng-template>
              </p-select>
            </div>
          }
        </div>
        <app-validation-summary [items]="pendingValidations" />
        <div class="form-actions">
          <span [pTooltip]="firstValidationMsg" tooltipPosition="top">
            <p-button
              type="submit"
              [label]="'category.save' | translate"
              [disabled]="!name.trim()"
            />
          </span>
          <p-button
            type="button"
            [label]="'category.cancel' | translate"
            severity="secondary"
            [outlined]="true"
            (onClick)="cancelled.emit()"
          />
        </div>
      </form>
    </div>
  `,
})
export class CategoryFormComponent {
  @ViewChild(NgForm) protected ngForm?: NgForm
  private readonly t = inject(TranslateService)

  get pendingValidations(): ValidationItem[] {
    const shouldShow = (this.ngForm?.dirty ?? false) || !!this._categoryToEdit
    if (!shouldShow) return []
    const items: ValidationItem[] = []
    if (!this.name.trim())
      items.push({ key: 'validation.category.name_required', fieldId: 'field-cat-name' })
    return items
  }

  get firstValidationMsg(): string | undefined {
    const key = this.pendingValidations[0]?.key
    return key ? this.t.instant(key) : undefined
  }
  @Input() set flatCategories(cats: CategoryTreeNode[]) {
    this.parentOptions = [
      { value: null as unknown as string, label: this._noParentLabel },
      ...cats.map((c) => ({ value: c.id, label: c.name })),
    ]
  }
  @Input() set categoryToEdit(cat: CategoryTreeNode | null) {
    this._categoryToEdit = cat
    if (cat) {
      this.name = cat.name
      this.type = cat.type
      this.parentId = cat.parentId
    }
  }
  get categoryToEdit(): CategoryTreeNode | null {
    return this._categoryToEdit
  }

  @Output() saved = new EventEmitter<{
    name: string
    type: CategoryType
    parentId: string | null
  }>()
  @Output() cancelled = new EventEmitter<void>()

  private _categoryToEdit: CategoryTreeNode | null = null
  private _noParentLabel = '—'

  name = ''
  type: CategoryType = 'exercise'
  parentId: string | null = null
  parentOptions: { value: string | null; label: string }[] = [
    { value: null, label: this._noParentLabel },
  ]

  readonly typeOptions: SelectOption[] = [
    { value: 'exercise', labelKey: 'category.type_exercise' },
    { value: 'tip', labelKey: 'category.type_tip' },
    { value: 'shared', labelKey: 'category.type_shared' },
  ]

  submit(): void {
    if (!this.name.trim()) return
    this.saved.emit({ name: this.name.trim(), type: this.type, parentId: this.parentId })
    if (!this._categoryToEdit) {
      this.name = ''
      this.parentId = null
    }
  }
}
