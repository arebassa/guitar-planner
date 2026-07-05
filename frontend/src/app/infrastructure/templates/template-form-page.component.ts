import { Component, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { FormsModule, NgForm } from '@angular/forms'
import { Router, ActivatedRoute } from '@angular/router'
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop'
import { TranslateService, TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Editor } from 'primeng/editor'
import { Select } from 'primeng/select'
import { Checkbox } from 'primeng/checkbox'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { Message } from 'primeng/message'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { ValidationSummaryComponent, ValidationItem } from '../shared/validation-summary.component'
import { DurationStepperInputComponent } from '../shared/duration-stepper-input.component'
import {
  ExercisePickerDialogComponent,
  type ExercisePickerResult,
} from '../shared/exercise-picker-dialog.component'
import { CategoryService } from '../../application/category.service'
import { TemplateService, type CreateTemplateInput } from '../../application/template.service'
import type { CategoryTreeNode } from '../../domain/category'
import type { BlockDurationMode, BlockInput, BlockMode } from '../../domain/template'

interface BlockDraft {
  mode: BlockMode
  categoryId: string
  exerciseId: string | null
  exerciseName: string | null
  durationMode: BlockDurationMode
  durationPercent: number
  durationSeconds: number | null
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
}

@Component({
  selector: 'app-template-form-page',
  standalone: true,
  imports: [
    FormsModule,
    DragDropModule,
    TranslatePipe,
    InputText,
    InputNumber,
    Select,
    Checkbox,
    Button,
    Editor,
    Tooltip,
    Message,
    Toast,
    ValidationSummaryComponent,
    DurationStepperInputComponent,
    ExercisePickerDialogComponent,
  ],
  providers: [MessageService],
  styles: [
    `
      .sticky-header {
        position: sticky;
        top: var(--topnav-height, 56px);
        z-index: 99;
        background: var(--surface-card);
        border-bottom: 1px solid var(--surface-border);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      }
      .sticky-header__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 24px;
        gap: 16px;
      }
      .sticky-header__title {
        margin: 0;
        font-size: var(--text-lg);
        font-weight: 700;
        flex: 1;
      }
      .page-content {
        max-width: 960px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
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
      .distribution-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .distribution-label {
        font-size: 0.82rem;
        color: var(--text-secondary);
      }
      .distribution-step {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-left: auto;
      }
      .distribution-step label {
        font-size: 0.82rem;
        color: var(--text-secondary);
      }
      .derived-total-hint {
        color: var(--text-secondary);
        font-size: 0.85rem;
      }
      .distribution-error {
        color: var(--danger);
        font-size: 0.82rem;
        margin: -6px 0 12px 0;
      }
      .block-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .block-row {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        border: 1px solid var(--border);
        border-radius: 6px;
        padding: 8px 12px;
        background: var(--surface-card);
      }
      .block-drag-handle {
        cursor: grab;
        color: var(--text-secondary);
        display: flex;
        align-items: center;
        flex-shrink: 0;
      }
      .block-drag-handle:active {
        cursor: grabbing;
      }
      .block-mode-toggle {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }
      .block-main {
        flex: 1;
        min-width: 200px;
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .block-category-select {
        flex: 1;
        min-width: 160px;
      }
      .duration-mode-toggle {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        flex-shrink: 0;
      }
      .block-num {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .block-num label {
        font-size: 11px;
        color: var(--text-secondary);
      }
      .block-inherit {
        display: flex;
        align-items: center;
        gap: 4px;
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
        max-width: 220px;
      }
      .pinned-exercise-chip__name {
        font-weight: 500;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pinned-exercise-placeholder {
        font-size: 13px;
        color: var(--text-secondary);
        font-style: italic;
      }
      .add-block-row {
        margin-top: 12px;
      }
      .cdk-drag-preview {
        background: var(--surface-card);
        border: 1px solid var(--primary-color);
        border-radius: 6px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
      }
      .cdk-drag-placeholder {
        opacity: 0.4;
      }
      .cdk-drag-animating {
        transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);
      }
      .block-list.cdk-drop-list-dragging .block-row:not(.cdk-drag-placeholder) {
        transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .sticky-header__bar {
          padding: 12px 16px;
        }
        .block-row {
          align-items: stretch;
        }
      }
    `,
  ],
  template: `
    <p-toast />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <p-button
          [text]="true"
          icon="pi pi-arrow-left"
          [ariaLabel]="'action.back' | translate"
          (onClick)="navigateBack()"
        />

        <h1 class="sticky-header__title">
          {{ (isEditMode() ? 'template.edit' : 'template.new') | translate }}
        </h1>

        <span [pTooltip]="firstValidationMsg" tooltipPosition="top">
          <p-button
            [label]="'action.save' | translate"
            [disabled]="!isValid()"
            (onClick)="submit()"
          />
        </span>
      </div>

      <app-validation-summary [items]="pendingValidations" />
    </div>

    @if (loading()) {
      <div class="page-content">
        <p style="color:var(--text-secondary)">
          {{ 'common.loading' | translate }}
        </p>
      </div>
    } @else if (loadError()) {
      <div class="page-content">
        <p-message severity="error" [text]="'template.load_error' | translate" />
      </div>
    } @else {
      <div class="page-content">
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
              [ngModel]="totalDurationMinutes"
              (ngModelChange)="onTotalDurationChange($event)"
              name="totalDurationMinutes"
              inputId="field-tpl-duration"
              [min]="1"
              [placeholder]="'template.total_duration_placeholder' | translate"
            />
            @if (!hasTotalDuration() && derivedTotalSeconds() > 0) {
              <span class="derived-total-hint">
                {{ 'template.derived_total' | translate }}:
                {{ formatDerived(derivedTotalSeconds()) }}
              </span>
            }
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
              <p-inputnumber
                [(ngModel)]="restDurationSeconds"
                name="restDurationSeconds"
                [min]="0"
              />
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

            @if (hasTotalDuration() && blocks().length > 0) {
              <div class="percent-status" [class.error]="!percentageOk()">
                {{ 'template.total_percent' | translate }}: {{ formatPercent(totalPercent()) }}%
                @if (!percentageOk()) {
                  <span class="percent-error-msg">
                    — {{ 'template.percent_must_be_100' | translate }}</span
                  >
                }
              </div>
            }

            @if (hasTotalDuration() && percentBlocks().length >= 1) {
              <div class="distribution-row">
                <span class="distribution-label"
                  >{{ 'template.distribution.label' | translate }}:</span
                >
                <p-button
                  type="button"
                  size="small"
                  severity="secondary"
                  [outlined]="true"
                  [label]="'template.distribution.uniform' | translate"
                  (onClick)="distributeUniform()"
                />
                <p-button
                  type="button"
                  size="small"
                  severity="secondary"
                  [outlined]="true"
                  icon="pi pi-arrow-up"
                  [label]="'template.distribution.incremental' | translate"
                  (onClick)="distributeIncremental()"
                />
                <p-button
                  type="button"
                  size="small"
                  severity="secondary"
                  [outlined]="true"
                  icon="pi pi-arrow-down"
                  [label]="'template.distribution.decremental' | translate"
                  (onClick)="distributeDecremental()"
                />
                <span class="distribution-step">
                  <label for="dist-step">{{ 'template.distribution.step' | translate }}</label>
                  <p-inputnumber
                    [(ngModel)]="distributionStep"
                    name="distributionStep"
                    inputId="dist-step"
                    [min]="1"
                    suffix="%"
                    [inputStyle]="{ width: '70px' }"
                  />
                </span>
              </div>
              @if (distributionError()) {
                <div class="distribution-error">
                  {{ distributionError()! | translate }}
                </div>
              }
            }

            <div class="block-list" cdkDropList (cdkDropListDropped)="onDrop($event)">
              @for (block of blocks(); track block.order) {
                <div class="block-row" cdkDrag>
                  <div
                    class="block-drag-handle"
                    cdkDragHandle
                    [attr.aria-label]="'template.block.reorder' | translate"
                  >
                    <i class="pi pi-bars"></i>
                  </div>

                  <div class="block-mode-toggle">
                    <p-button
                      type="button"
                      icon="pi pi-tags"
                      size="small"
                      [text]="block.mode !== 'category'"
                      [outlined]="block.mode !== 'category'"
                      [severity]="block.mode === 'category' ? 'primary' : 'secondary'"
                      [pTooltip]="'template.block.mode.category' | translate"
                      tooltipPosition="top"
                      (onClick)="setBlockMode(block, 'category')"
                    />
                    <p-button
                      type="button"
                      icon="pi pi-thumbtack"
                      size="small"
                      [text]="block.mode !== 'pinned'"
                      [outlined]="block.mode !== 'pinned'"
                      [severity]="block.mode === 'pinned' ? 'primary' : 'secondary'"
                      [pTooltip]="'template.block.mode.pinned' | translate"
                      tooltipPosition="top"
                      (onClick)="setBlockMode(block, 'pinned')"
                    />
                  </div>

                  @if (block.mode === 'category') {
                    <div class="block-main">
                      <p-select
                        class="block-category-select"
                        [(ngModel)]="block.categoryId"
                        [name]="'catId_' + block.order"
                        [options]="categoryOptions"
                        optionValue="value"
                        optionLabel="label"
                        [style]="{ width: '100%' }"
                        (ngModelChange)="markBlocksChanged()"
                      />
                      <div class="block-num">
                        <label>{{ 'template.block.min' | translate }}</label>
                        <p-inputnumber
                          [(ngModel)]="block.minExercises"
                          [name]="'min_' + block.order"
                          [min]="1"
                          [inputStyle]="{ width: '56px' }"
                          (ngModelChange)="markBlocksChanged()"
                        />
                      </div>
                      <div class="block-num">
                        <label>{{ 'template.block.max' | translate }}</label>
                        <p-inputnumber
                          [(ngModel)]="block.maxExercises"
                          [name]="'max_' + block.order"
                          [min]="1"
                          [inputStyle]="{ width: '56px' }"
                          (ngModelChange)="markBlocksChanged()"
                        />
                      </div>
                      <div class="block-inherit">
                        <p-checkbox
                          [(ngModel)]="block.inheritSubcategories"
                          [name]="'inherit_' + block.order"
                          [binary]="true"
                          [inputId]="'inherit_' + block.order"
                          (ngModelChange)="markBlocksChanged()"
                        />
                        <label
                          [for]="'inherit_' + block.order"
                          style="cursor:pointer;font-size:12px;color:var(--text-secondary)"
                          [pTooltip]="'template.block.inherit_subcategories' | translate"
                          tooltipPosition="top"
                        >
                          {{ 'template.block.inherit_short' | translate }}
                        </label>
                      </div>
                    </div>
                  } @else {
                    <div class="block-main">
                      @if (block.exerciseId) {
                        <span class="pinned-exercise-chip">
                          <span class="pinned-exercise-chip__name">{{ block.exerciseName }}</span>
                          <p-button
                            type="button"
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
                  }

                  <div class="duration-mode-toggle">
                    <p-button
                      type="button"
                      label="%"
                      size="small"
                      [severity]="block.durationMode === 'percent' ? 'primary' : 'secondary'"
                      [outlined]="block.durationMode !== 'percent'"
                      [disabled]="!hasTotalDuration()"
                      [pTooltip]="'template.block.duration_mode.percent' | translate"
                      tooltipPosition="top"
                      (onClick)="setBlockDurationMode(block, 'percent')"
                    />
                    <p-button
                      type="button"
                      icon="pi pi-clock"
                      size="small"
                      [severity]="block.durationMode === 'fixed' ? 'primary' : 'secondary'"
                      [outlined]="block.durationMode !== 'fixed'"
                      [pTooltip]="'template.block.duration_mode.fixed' | translate"
                      tooltipPosition="top"
                      (onClick)="setBlockDurationMode(block, 'fixed')"
                    />
                  </div>

                  <div class="block-num">
                    @if (block.durationMode === 'percent') {
                      <label>{{ 'template.block.duration_percent' | translate }}</label>
                      <p-inputnumber
                        [ngModel]="block.durationPercent"
                        (ngModelChange)="onPercentChange(block, $event)"
                        [name]="'pct_' + block.order"
                        [min]="0"
                        [max]="100"
                        suffix="%"
                        [inputStyle]="{ width: '72px' }"
                      />
                    } @else {
                      <label>{{ 'template.block.duration_fixed' | translate }}</label>
                      <app-duration-stepper-input
                        [seconds]="block.durationSeconds"
                        (secondsChange)="onDurationChange(block, $event)"
                        [tooltip]="'template.block.duration_mmss' | translate"
                        [inputAriaLabel]="'template.block.duration_mmss' | translate"
                        [decreaseAriaLabel]="'template.block.duration_decrease' | translate"
                        [increaseAriaLabel]="'template.block.duration_increase' | translate"
                      />
                    }
                  </div>

                  <p-button
                    type="button"
                    icon="pi pi-times"
                    severity="secondary"
                    [text]="true"
                    size="small"
                    [ariaLabel]="'template.block.remove' | translate"
                    [pTooltip]="'template.block.remove' | translate"
                    tooltipPosition="top"
                    (onClick)="removeBlock(block.order)"
                  />
                </div>
              }
            </div>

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
        </form>
      </div>
    }

    <app-exercise-picker-dialog
      [visible]="showExercisePicker()"
      (visibleChange)="showExercisePicker.set($event)"
      (exerciseSelected)="onExerciseSelected($event)"
    />
  `,
})
export class TemplateFormPageComponent implements OnInit {
  @ViewChild(NgForm) protected ngForm?: NgForm
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly categorySvc = inject(CategoryService)
  private readonly templateSvc = inject(TemplateService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)
  private _initialized = false

  flatCategories: CategoryTreeNode[] = []
  categoryOptions: { value: string; label: string }[] = []

  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly isEditMode = signal(false)
  readonly templateId = signal<string | null>(null)
  readonly totalDurationSignal = signal<number | null>(null)

  name = ''
  description = ''
  totalDurationMinutes: number | null = null
  restBetweenExercises = true
  restDurationSeconds = 30
  longRestEveryNExercises: number | null = null

  distributionStep = 5

  readonly blocks = signal<BlockDraft[]>([])
  readonly blocksDirty = signal(false)
  readonly distributionError = signal<string | null>(null)
  readonly showExercisePicker = signal(false)
  private readonly pickingForBlockOrder = signal<number | null>(null)

  readonly hasTotalDuration = computed(
    () => this.totalDurationSignal() !== null && this.totalDurationSignal()! > 0,
  )
  readonly derivedTotalSeconds = computed(() =>
    this.blocks()
      .filter((b) => b.durationMode === 'fixed')
      .reduce((s, b) => s + (b.durationSeconds || 0), 0),
  )
  readonly allBlocksFixed = computed(
    () => this.blocks().length > 0 && this.blocks().every((b) => b.durationMode === 'fixed'),
  )
  readonly totalPercent = computed(() => {
    const totalSec = (this.totalDurationSignal() || 0) * 60
    if (!totalSec) return 0
    return this.blocks().reduce((sum, b) => {
      if (b.durationMode === 'fixed') return sum + ((b.durationSeconds || 0) / totalSec) * 100
      return sum + (b.durationPercent || 0)
    }, 0)
  })
  readonly percentageOk = computed(() => Math.round(this.totalPercent()) === 100)
  readonly remainingPercent = computed(() => {
    const totalSec = (this.totalDurationSignal() || 0) * 60
    if (!totalSec) return 100
    const fixedPct = this.blocks()
      .filter((b) => b.durationMode === 'fixed')
      .reduce((s, b) => s + ((b.durationSeconds || 0) / totalSec) * 100, 0)
    return 100 - fixedPct
  })
  readonly percentBlocks = computed(() => this.blocks().filter((b) => b.durationMode === 'percent'))

  get pendingValidations(): ValidationItem[] {
    const shouldShow = (this.ngForm?.dirty ?? false) || this.blocksDirty() || this.isEditMode()
    if (!shouldShow) return []
    const items: ValidationItem[] = []
    if (!this.name.trim())
      items.push({
        key: 'validation.template.name_required',
        fieldId: 'field-tpl-name',
      })
    if (this.blocks().length === 0) items.push({ key: 'validation.template.blocks_required' })
    if (this.hasTotalDuration() && !this.percentageOk() && this.blocks().length > 0)
      items.push({ key: 'validation.template.blocks_sum_100' })
    if (!this.hasTotalDuration() && this.blocks().length > 0 && !this.allBlocksFixed())
      items.push({ key: 'validation.template.blocks_fixed_without_total' })
    if (!this.hasTotalDuration() && this.blocks().length > 0 && this.derivedTotalSeconds() <= 0)
      items.push({ key: 'validation.template.fixed_duration_required' })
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
    const id = this.route.snapshot.paramMap.get('id')

    try {
      const tree = await this.categorySvc.getAll()
      this.flatCategories = this.flattenTree(tree)
      this.categoryOptions = this.flatCategories.map((c) => ({
        value: c.id,
        label: c.name,
      }))
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('template.categories_load_error'),
      })
    }

    if (id) {
      this.templateId.set(id)
      this.isEditMode.set(true)
      await this.loadTemplate(id)
    } else {
      this.addBlock()
    }
    this._initialized = true
  }

  private async loadTemplate(id: string): Promise<void> {
    this.loading.set(true)
    try {
      const t = await this.templateSvc.getOne(id)
      this.name = t.name
      this.description = t.description ?? ''
      this.totalDurationMinutes = t.totalDurationMinutes
      this.totalDurationSignal.set(this.totalDurationMinutes)
      this.restBetweenExercises = t.restBetweenExercises
      this.restDurationSeconds = t.restDurationSeconds
      this.longRestEveryNExercises = t.longRestEveryNExercises
      this.blocks.set(
        t.blocks.map((b) => ({
          mode: b.mode,
          categoryId: b.categoryId ?? this.flatCategories[0]?.id ?? '',
          exerciseId: b.exerciseId,
          exerciseName: b.exerciseName,
          durationMode: b.durationMode ?? 'percent',
          durationPercent: b.durationPercent ?? 0,
          durationSeconds: b.durationSeconds ?? null,
          minExercises: b.minExercises,
          maxExercises: b.maxExercises,
          inheritSubcategories: b.inheritSubcategories,
          order: b.order,
        })),
      )
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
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
        durationMode: this.hasTotalDuration() ? 'percent' : 'fixed',
        durationPercent: 0,
        durationSeconds: this.hasTotalDuration() ? null : 120,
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
    this.distributionError.set(null)
  }

  onDrop(event: CdkDragDrop<BlockDraft[]>): void {
    const updated = [...this.blocks()]
    moveItemInArray(updated, event.previousIndex, event.currentIndex)
    this.blocks.set(updated.map((b, i) => ({ ...b, order: i + 1 })))
    this.blocksDirty.set(true)
  }

  /** Bump the blocks signal so percent/validation computeds recompute after an
   *  in-place ngModel edit of a block field. */
  markBlocksChanged(): void {
    this.blocks.update((bs) => [...bs])
    this.blocksDirty.set(true)
  }

  onPercentChange(block: BlockDraft, value: number | null): void {
    block.durationPercent = value ?? 0
    this.blocks.update((arr) => [...arr])
    this.blocksDirty.set(true)
    this.distributionError.set(null)
  }

  onTotalDurationChange(value: number | null): void {
    const previous = this.totalDurationSignal()
    this.totalDurationMinutes = value
    this.totalDurationSignal.set(value)
    this.distributionError.set(null)

    if (!value && previous && previous > 0) {
      const previousTotalSeconds = previous * 60
      this.blocks.set(
        this.blocks().map((b) =>
          b.durationMode === 'percent'
            ? {
                ...b,
                durationMode: 'fixed',
                durationSeconds: Math.max(
                  1,
                  Math.round((b.durationPercent / 100) * previousTotalSeconds),
                ),
                durationPercent: 0,
              }
            : b,
        ),
      )
      this.blocksDirty.set(true)
    }
  }

  setBlockDurationMode(block: BlockDraft, mode: BlockDurationMode): void {
    if (block.durationMode === mode || (mode === 'percent' && !this.hasTotalDuration())) return
    block.durationMode = mode
    if (mode === 'fixed') {
      block.durationSeconds = 120
      block.durationPercent = 0
    } else {
      block.durationPercent = 0
      block.durationSeconds = null
    }
    this.markBlocksChanged()
    this.distributionError.set(null)
  }

  onDurationChange(block: BlockDraft, seconds: number): void {
    block.durationSeconds = seconds
    this.markBlocksChanged()
    this.distributionError.set(null)
  }

  formatDerived(seconds: number): string {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const remainingSeconds = seconds % 60
    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
    }
    return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
  }

  formatPercent(value: number): string {
    return Number.isInteger(value) ? String(value) : value.toFixed(1)
  }

  setBlockMode(block: BlockDraft, mode: BlockMode): void {
    if (block.mode === mode) return
    block.mode = mode
    this.onBlockModeChange(block)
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

  // --- Percentage distribution -------------------------------------------------

  distributeUniform(): void {
    const percentBlocks = this.percentBlocks()
    const n = percentBlocks.length
    if (n === 0) return
    const remaining = Math.round(this.remainingPercent())
    const base = Math.floor(remaining / n)
    const updated = this.blocks().map((b) => {
      if (b.durationMode !== 'percent') return b
      const idx = percentBlocks.indexOf(b)
      return {
        ...b,
        durationPercent: idx === n - 1 ? remaining - base * (n - 1) : base,
      }
    })
    this.blocks.set(updated)
    this.blocksDirty.set(true)
    this.distributionError.set(null)
  }

  distributeIncremental(): void {
    this.applyRamp('asc')
  }

  distributeDecremental(): void {
    this.applyRamp('desc')
  }

  private applyRamp(direction: 'asc' | 'desc'): void {
    const percentBlocks = this.percentBlocks()
    const n = percentBlocks.length
    if (n === 0) return
    const step = this.distributionStep
    const remaining = Math.round(this.remainingPercent())
    const base = Math.floor((remaining - (step * n * (n - 1)) / 2) / n)
    if (base < 1) {
      this.distributionError.set('template.distribution.error_step_too_large')
      return
    }
    const values = Array.from({ length: n }, (_, i) =>
      direction === 'asc' ? base + step * i : base + step * (n - 1 - i),
    )
    const remainder = remaining - values.reduce((a, b) => a + b, 0)
    values[n - 1] += remainder
    let percentIndex = 0
    const updated = this.blocks().map((b) =>
      b.durationMode === 'percent' ? { ...b, durationPercent: values[percentIndex++] } : b,
    )
    this.blocks.set(updated)
    this.blocksDirty.set(true)
    this.distributionError.set(null)
  }

  // --- Pinned exercise picker --------------------------------------------------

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

  // --- Submit / navigation -----------------------------------------------------

  isValid(): boolean {
    return (
      this.name.trim().length > 0 &&
      this.blocks().length > 0 &&
      (this.hasTotalDuration()
        ? this.percentageOk()
        : this.allBlocksFixed() && this.derivedTotalSeconds() > 0) &&
      this.blocks().every((b) =>
        b.mode === 'pinned'
          ? b.exerciseId !== null
          : b.categoryId.length > 0 && b.minExercises <= b.maxExercises,
      )
    )
  }

  async submit(): Promise<void> {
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
          durationMode: b.durationMode,
          durationPercent: b.durationMode === 'percent' ? b.durationPercent : null,
          durationSeconds: b.durationMode === 'fixed' ? b.durationSeconds : null,
          minExercises: b.minExercises,
          maxExercises: b.maxExercises,
          inheritSubcategories: b.inheritSubcategories,
          order: b.order,
        }),
      ),
    }
    try {
      const id = this.templateId()
      if (this.isEditMode() && id) {
        await this.templateSvc.update(id, input)
      } else {
        await this.templateSvc.create(input)
      }
      this.navigateBack()
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('template.save_error'),
      })
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/templates'])
  }

  private editorValue(html: string): string | null {
    if (!html || html === '<p><br></p>') return null
    return html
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
