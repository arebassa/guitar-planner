import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
  inject,
  signal,
  computed,
} from '@angular/core'
import { FormsModule, NgForm } from '@angular/forms'
import { TranslateService, TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Editor } from 'primeng/editor'
import { Select } from 'primeng/select'
import { SelectButton } from 'primeng/selectbutton'
import { Checkbox } from 'primeng/checkbox'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { ValidationSummaryComponent, ValidationItem } from '../shared/validation-summary.component'
import {
  ExercisePickerDialogComponent,
  type ExercisePickerResult,
} from '../shared/exercise-picker-dialog.component'
import { CategoryService } from '../../application/category.service'
import type { CategoryTreeNode } from '../../domain/category'
import type { CreateTemplateInput } from '../../application/template.service'
import type { BlockInput, BlockMode, PracticeTemplate } from '../../domain/template'

interface BlockDraft {
  mode: BlockMode
  categoryId: string
  exerciseId: string | null
  exerciseName: string | null
  durationPercent: number
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
}

@Component({
  selector: 'app-template-form',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    InputText,
    InputNumber,
    Select,
    SelectButton,
    Checkbox,
    Button,
    Editor,
    Tooltip,
    Toast,
    ValidationSummaryComponent,
    ExercisePickerDialogComponent,
  ],
  providers: [MessageService],
  styles: [
    `
      .form-title {
        font-size: 1.15rem;
        font-weight: 700;
        color: var(--text);
        margin: 0 0 20px 0;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 16px;
      }
      .field label {
        font-size: 13px;
        color: var(--text-secondary);
      }
      .field--inline {
        flex-direction: row;
        align-items: center;
        gap: 8px;
        padding: 8px 0;
      }
      .field--compact {
        margin-bottom: 0;
      }
      .blocks-fieldset {
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 14px 16px;
        margin: 8px 0 4px 0;
      }
      .blocks-fieldset legend {
        font-size: 0.85rem;
        font-weight: 600;
        color: var(--text-secondary);
        padding: 0 6px;
      }
      .percent-status {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.88rem;
        color: var(--text-secondary);
        margin-bottom: 12px;
        font-family: var(--font-mono);
      }
      .percent-status.error {
        color: var(--danger);
      }
      .percent-error-msg {
        font-family: inherit;
        font-size: 0.82rem;
      }
      .block-card {
        border: 1px solid var(--border);
        border-radius: 6px;
        padding: 16px;
        margin-bottom: 12px;
      }
      .block-mode-row {
        margin-bottom: 16px;
      }
      .block-fields {
        display: flex;
        flex-direction: column;
      }
      .block-row-inline {
        display: flex;
        align-items: flex-end;
        gap: 16px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .block-remove-row {
        display: flex;
        justify-content: flex-end;
        margin-top: 12px;
        padding-top: 12px;
        border-top: 1px solid var(--border);
      }
      .pinned-exercise-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .pinned-exercise-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        background: color-mix(in srgb, var(--primary-color) 12%, transparent);
        border: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
        border-radius: 4px;
        font-size: 13px;
        color: var(--primary-color);
      }
      .pinned-exercise-chip__name {
        font-weight: 500;
      }
      .pinned-exercise-placeholder {
        font-size: 13px;
        color: var(--text-secondary);
        font-style: italic;
      }
      .add-block-row {
        margin-top: 12px;
      }
      .form-actions {
        display: flex;
        gap: 10px;
        justify-content: flex-end;
        margin-top: 24px;
        padding-top: 16px;
        border-top: 1px solid var(--border);
      }
      @media (max-width: 767px) {
        .block-row-inline {
          flex-direction: column;
          align-items: stretch;
        }
        .block-row-inline .field--compact {
          width: 100%;
        }
        .pinned-exercise-row {
          flex-direction: column;
          align-items: flex-start;
        }
        .form-actions {
          flex-direction: column;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <div class="card">
      <h2 class="form-title">
        {{ (templateToEdit ? 'template.edit' : 'template.new') | translate }}
      </h2>

      <form (ngSubmit)="submit()">
        <div class="field">
          <label for="field-tpl-name">{{ 'template.name' | translate }}</label>
          <input
            pInputText
            [(ngModel)]="name"
            name="name"
            id="field-tpl-name"
            required
            style="width:100%"
          />
        </div>

        <div class="field">
          <label>{{ 'template.description' | translate }}</label>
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

        <div class="field">
          <label for="field-tpl-duration">{{ 'template.total_duration' | translate }}</label>
          <p-inputnumber
            [(ngModel)]="totalDurationMinutes"
            name="totalDurationMinutes"
            inputId="field-tpl-duration"
            [min]="1"
            required
          />
        </div>

        <div class="field field--inline">
          <p-checkbox
            [(ngModel)]="restBetweenExercises"
            name="restBetweenExercises"
            [binary]="true"
            inputId="restToggle"
          />
          <label for="restToggle" style="cursor:pointer">{{
            'template.rest_between' | translate
          }}</label>
        </div>

        @if (restBetweenExercises) {
          <div class="field">
            <label>{{ 'template.rest_duration' | translate }}</label>
            <p-inputnumber [(ngModel)]="restDurationSeconds" name="restDurationSeconds" [min]="0" />
          </div>

          <div class="field">
            <label>{{ 'template.long_rest_every' | translate }}</label>
            <p-inputnumber
              [(ngModel)]="longRestEveryNExercises"
              name="longRestEveryNExercises"
              [min]="1"
            />
          </div>
        }

        <fieldset class="blocks-fieldset">
          <legend>{{ 'template.blocks' | translate }}</legend>

          <div class="percent-status" [class.error]="!percentageOk()">
            {{ 'template.total_percent' | translate }}: {{ totalPercent() }}%
            @if (!percentageOk()) {
              <span class="percent-error-msg">
                — {{ 'template.percent_must_be_100' | translate }}</span
              >
            }
          </div>

          @for (block of blocks(); track block.order) {
            <div class="block-card">
              <div class="block-mode-row">
                <p-selectbutton
                  [(ngModel)]="block.mode"
                  [name]="'mode_' + block.order"
                  [options]="blockModeOptions"
                  optionValue="value"
                  optionLabel="label"
                  [allowEmpty]="false"
                  (ngModelChange)="onBlockModeChange(block)"
                />
              </div>

              @if (block.mode === 'category') {
                <div class="block-fields">
                  <div class="field">
                    <label>{{ 'template.block.category' | translate }}</label>
                    <p-select
                      [(ngModel)]="block.categoryId"
                      [name]="'catId_' + block.order"
                      [options]="categoryOptions"
                      optionValue="value"
                      optionLabel="label"
                      [style]="{ width: '100%' }"
                      (ngModelChange)="markBlocksChanged()"
                    />
                  </div>

                  <div class="block-row-inline">
                    <div class="field field--compact">
                      <label>{{ 'template.block.duration_percent' | translate }}</label>
                      <p-inputnumber
                        [(ngModel)]="block.durationPercent"
                        [name]="'pct_' + block.order"
                        [min]="1"
                        [max]="100"
                        suffix="%"
                        [inputStyle]="{ width: '80px' }"
                        (ngModelChange)="markBlocksChanged()"
                      />
                    </div>
                    <div class="field field--compact">
                      <label>{{ 'template.block.min' | translate }}</label>
                      <p-inputnumber
                        [(ngModel)]="block.minExercises"
                        [name]="'min_' + block.order"
                        [min]="1"
                        [inputStyle]="{ width: '60px' }"
                        (ngModelChange)="markBlocksChanged()"
                      />
                    </div>
                    <div class="field field--compact">
                      <label>{{ 'template.block.max' | translate }}</label>
                      <p-inputnumber
                        [(ngModel)]="block.maxExercises"
                        [name]="'max_' + block.order"
                        [min]="1"
                        [inputStyle]="{ width: '60px' }"
                        (ngModelChange)="markBlocksChanged()"
                      />
                    </div>
                  </div>

                  <div class="field field--inline">
                    <p-checkbox
                      [(ngModel)]="block.inheritSubcategories"
                      [name]="'inherit_' + block.order"
                      [binary]="true"
                      [inputId]="'inherit_' + block.order"
                    />
                    <label [for]="'inherit_' + block.order" style="cursor:pointer">
                      {{ 'template.block.inherit_subcategories' | translate }}
                    </label>
                  </div>
                </div>
              }

              @if (block.mode === 'pinned') {
                <div class="block-fields">
                  <div class="field">
                    <label>{{ 'template.block.exercise' | translate }}</label>
                    <div class="pinned-exercise-row">
                      @if (block.exerciseId) {
                        <span class="pinned-exercise-chip">
                          <span class="pinned-exercise-chip__name">{{ block.exerciseName }}</span>
                          <p-button
                            [text]="true"
                            icon="pi pi-times"
                            size="small"
                            severity="secondary"
                            [ariaLabel]="'action.clear' | translate"
                            (onClick)="clearPinnedExercise(block)"
                          />
                        </span>
                      } @else {
                        <span class="pinned-exercise-placeholder">{{
                          'template.block.no_exercise_selected' | translate
                        }}</span>
                      }
                      <p-button
                        type="button"
                        [label]="
                          (block.exerciseId ? 'action.change' : 'template.block.select_exercise')
                            | translate
                        "
                        severity="secondary"
                        [outlined]="true"
                        size="small"
                        (onClick)="openExercisePicker(block.order)"
                      />
                    </div>
                  </div>

                  <div class="block-row-inline">
                    <div class="field field--compact">
                      <label>{{ 'template.block.duration_percent' | translate }}</label>
                      <p-inputnumber
                        [(ngModel)]="block.durationPercent"
                        [name]="'pct_pinned_' + block.order"
                        [min]="1"
                        [max]="100"
                        suffix="%"
                        [inputStyle]="{ width: '80px' }"
                        (ngModelChange)="markBlocksChanged()"
                      />
                    </div>
                  </div>
                </div>
              }

              <div class="block-remove-row">
                <p-button
                  type="button"
                  icon="pi pi-times"
                  [label]="'template.block.remove' | translate"
                  severity="secondary"
                  [outlined]="true"
                  size="small"
                  (onClick)="removeBlock(block.order)"
                />
              </div>
            </div>
          }

          <div class="add-block-row">
            <p-button
              type="button"
              [label]="'template.add_block' | translate"
              icon="pi pi-plus"
              severity="secondary"
              [outlined]="true"
              size="small"
              (onClick)="addBlock()"
            />
          </div>
        </fieldset>

        <app-validation-summary [items]="pendingValidations" />
        <div class="form-actions">
          <p-button
            type="button"
            [label]="'template.cancel' | translate"
            severity="secondary"
            [outlined]="true"
            (onClick)="cancelled.emit()"
          />
          <span [pTooltip]="firstValidationMsg" tooltipPosition="top">
            <p-button type="submit" [label]="'template.save' | translate" [disabled]="!isValid()" />
          </span>
        </div>
      </form>

      <app-exercise-picker-dialog
        [visible]="showExercisePicker()"
        (visibleChange)="showExercisePicker.set($event)"
        (exerciseSelected)="onExerciseSelected($event)"
      />
    </div>
  `,
})
export class TemplateFormComponent implements OnInit {
  @Input() templateToEdit: PracticeTemplate | null = null
  @Output() saved = new EventEmitter<CreateTemplateInput>()
  @Output() cancelled = new EventEmitter<void>()

  @ViewChild(NgForm) protected ngForm?: NgForm
  private readonly categorySvc = inject(CategoryService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)
  private _initialized = false

  flatCategories: CategoryTreeNode[] = []
  categoryOptions: { value: string; label: string }[] = []
  blockModeOptions: { value: BlockMode; label: string }[] = []

  name = ''
  description = ''
  totalDurationMinutes = 60
  restBetweenExercises = true
  restDurationSeconds = 30
  longRestEveryNExercises: number | null = null

  readonly blocks = signal<BlockDraft[]>([])
  readonly blocksDirty = signal(false)
  readonly showExercisePicker = signal(false)
  private readonly pickingForBlockOrder = signal<number | null>(null)

  readonly totalPercent = computed(() =>
    this.blocks().reduce((s, b) => s + (b.durationPercent || 0), 0),
  )
  readonly percentageOk = computed(() => Math.round(this.totalPercent() * 100) === 10000)

  get pendingValidations(): ValidationItem[] {
    const shouldShow = (this.ngForm?.dirty ?? false) || this.blocksDirty() || !!this.templateToEdit
    if (!shouldShow) return []
    const items: ValidationItem[] = []
    if (!this.name.trim())
      items.push({ key: 'validation.template.name_required', fieldId: 'field-tpl-name' })
    if (this.totalDurationMinutes <= 0)
      items.push({ key: 'validation.template.duration_required', fieldId: 'field-tpl-duration' })
    if (this.blocks().length === 0) items.push({ key: 'validation.template.blocks_required' })
    if (!this.percentageOk() && this.blocks().length > 0)
      items.push({ key: 'validation.template.blocks_sum_100' })
    if (this.blocks().some((b) => b.mode === 'category' && b.minExercises > b.maxExercises))
      items.push({ key: 'validation.template.blocks_minmax' })
    if (this.blocks().some((b) => b.mode === 'category' && !b.categoryId))
      items.push({ key: 'validation.template.block_category_required' })
    if (this.blocks().some((b) => b.mode === 'pinned' && b.exerciseId === null))
      items.push({ key: 'validation.template.block_exercise_required' })
    return items
  }

  get firstValidationMsg(): string | undefined {
    const key = this.pendingValidations[0]?.key
    return key ? this.t.instant(key) : undefined
  }

  async ngOnInit(): Promise<void> {
    this.blockModeOptions = [
      { value: 'category', label: this.t.instant('template.block.mode.category') },
      { value: 'pinned', label: this.t.instant('template.block.mode.pinned') },
    ]

    try {
      const tree = await this.categorySvc.getAll()
      this.flatCategories = this.flattenTree(tree)
      this.categoryOptions = this.flatCategories.map((c) => ({ value: c.id, label: c.name }))
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('template.categories_load_error'),
      })
    }

    if (this.templateToEdit) {
      const t = this.templateToEdit
      this.name = t.name
      this.description = t.description ?? ''
      this.totalDurationMinutes = t.totalDurationMinutes
      this.restBetweenExercises = t.restBetweenExercises
      this.restDurationSeconds = t.restDurationSeconds
      this.longRestEveryNExercises = t.longRestEveryNExercises
      this.blocks.set(
        t.blocks.map((b) => ({
          mode: b.mode,
          categoryId: b.categoryId ?? this.flatCategories[0]?.id ?? '',
          exerciseId: b.exerciseId,
          exerciseName: b.exerciseName,
          durationPercent: b.durationPercent,
          minExercises: b.minExercises,
          maxExercises: b.maxExercises,
          inheritSubcategories: b.inheritSubcategories,
          order: b.order,
        })),
      )
    } else {
      this.addBlock()
    }
    this._initialized = true
  }

  addBlock(): void {
    const order = this.blocks().length + 1
    this.blocks.update((bs) => [
      ...bs,
      {
        mode: 'category',
        categoryId: this.flatCategories[0]?.id ?? '',
        exerciseId: null,
        exerciseName: null,
        durationPercent: 0,
        minExercises: 1,
        maxExercises: 5,
        inheritSubcategories: true,
        order,
      },
    ])
    if (this._initialized) this.blocksDirty.set(true)
  }

  removeBlock(order: number): void {
    this.blocks.update((bs) =>
      bs.filter((b) => b.order !== order).map((b, i) => ({ ...b, order: i + 1 })),
    )
    this.blocksDirty.set(true)
  }

  /** Bump the blocks signal so percent/validation computeds recompute after an
   *  in-place ngModel edit of a block field. */
  markBlocksChanged(): void {
    this.blocks.update((bs) => [...bs])
    this.blocksDirty.set(true)
  }

  onBlockModeChange(block: BlockDraft): void {
    if (block.mode === 'pinned') {
      block.exerciseId = null
      block.exerciseName = null
    } else {
      block.categoryId = this.flatCategories[0]?.id ?? ''
      block.minExercises = 1
      block.maxExercises = 5
      block.inheritSubcategories = true
    }
    this.markBlocksChanged()
  }

  openExercisePicker(order: number): void {
    this.pickingForBlockOrder.set(order)
    this.showExercisePicker.set(true)
  }

  onExerciseSelected(result: ExercisePickerResult): void {
    const order = this.pickingForBlockOrder()
    const block = this.blocks().find((b) => b.order === order)
    if (block) {
      block.exerciseId = result.id
      block.exerciseName = result.name
      this.markBlocksChanged()
    }
  }

  clearPinnedExercise(block: BlockDraft): void {
    block.exerciseId = null
    block.exerciseName = null
    this.markBlocksChanged()
  }

  isValid(): boolean {
    return (
      this.name.trim().length > 0 &&
      this.totalDurationMinutes > 0 &&
      this.blocks().length > 0 &&
      this.percentageOk() &&
      this.blocks().every((b) =>
        b.mode === 'pinned'
          ? b.exerciseId !== null
          : b.categoryId.length > 0 && b.minExercises <= b.maxExercises,
      )
    )
  }

  submit(): void {
    if (!this.isValid()) return
    const input: CreateTemplateInput = {
      name: this.name.trim(),
      description: this.editorValue(this.description),
      totalDurationMinutes: this.totalDurationMinutes,
      restBetweenExercises: this.restBetweenExercises,
      restDurationSeconds: this.restDurationSeconds,
      longRestEveryNExercises: this.longRestEveryNExercises,
      blocks: this.blocks().map(
        (b): BlockInput => ({
          mode: b.mode,
          categoryId: b.mode === 'category' ? b.categoryId : null,
          exerciseId: b.mode === 'pinned' ? b.exerciseId : null,
          durationPercent: b.durationPercent,
          minExercises: b.minExercises,
          maxExercises: b.maxExercises,
          inheritSubcategories: b.inheritSubcategories,
          order: b.order,
        }),
      ),
    }
    this.saved.emit(input)
    if (!this.templateToEdit) this.reset()
  }

  private editorValue(html: string): string | null {
    if (!html || html === '<p><br></p>') return null
    return html
  }

  private reset(): void {
    this.name = ''
    this.description = ''
    this.totalDurationMinutes = 60
    this.restBetweenExercises = true
    this.restDurationSeconds = 30
    this.longRestEveryNExercises = null
    this.blocks.set([])
    this.addBlock()
  }

  private flattenTree(nodes: CategoryTreeNode[]): CategoryTreeNode[] {
    const result: CategoryTreeNode[] = []
    const visit = (node: CategoryTreeNode) => {
      result.push(node)
      node.children.forEach(visit)
    }
    nodes.forEach(visit)
    return result
  }
}
