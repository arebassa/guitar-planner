import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop'
import { Component, EventEmitter, Input, Output } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Checkbox } from 'primeng/checkbox'
import { InputNumber } from 'primeng/inputnumber'
import { Select } from 'primeng/select'
import { Tooltip } from 'primeng/tooltip'
import { DurationStepperInputComponent } from '../shared/duration-stepper-input.component'

export type TemplateBlockMode = 'category' | 'pinned'
export type TemplateBlockDurationMode = 'percent' | 'fixed'

export interface TemplateBlockDraft {
  mode: TemplateBlockMode
  categoryId: string
  exerciseId: string | null
  exerciseName: string | null
  variationId: string | null
  durationMode: TemplateBlockDurationMode
  durationPercent: number
  durationSeconds: number | null
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
}

export interface TemplateBlockOption {
  value: string
  label: string
}

@Component({
  selector: 'app-practice-template-block-editor',
  standalone: true,
  imports: [
    FormsModule,
    DragDropModule,
    TranslatePipe,
    Button,
    Checkbox,
    InputNumber,
    Select,
    Tooltip,
    DurationStepperInputComponent,
  ],
  styles: [
    `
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
      .block-inherit label {
        cursor: pointer;
        font-size: 12px;
        color: var(--text-secondary);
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
      .block-variation-select {
        min-width: 180px;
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
        .block-row {
          align-items: stretch;
        }
      }
    `,
  ],
  template: `
    <fieldset class="blocks-fieldset">
      <legend>{{ 'template.blocks' | translate }}</legend>

      @if (hasTotalDuration && blocks.length > 0) {
        <div class="percent-status" [class.error]="!percentageOk">
          {{ 'template.total_percent' | translate }}: {{ formattedTotalPercent }}%
          @if (!percentageOk) {
            <span class="percent-error-msg">
              — {{ 'template.percent_must_be_100' | translate }}</span
            >
          }
        </div>
      }

      @if (hasTotalDuration && percentBlockCount >= 1) {
        <div class="distribution-row">
          <span class="distribution-label">{{ 'template.distribution.label' | translate }}:</span>
          <p-button
            type="button"
            size="small"
            severity="secondary"
            [outlined]="true"
            [label]="'template.distribution.uniform' | translate"
            (onClick)="distributeUniform.emit()"
          />
          <p-button
            type="button"
            size="small"
            severity="secondary"
            [outlined]="true"
            icon="pi pi-arrow-up"
            [label]="'template.distribution.incremental' | translate"
            (onClick)="distributeIncremental.emit()"
          />
          <p-button
            type="button"
            size="small"
            severity="secondary"
            [outlined]="true"
            icon="pi pi-arrow-down"
            [label]="'template.distribution.decremental' | translate"
            (onClick)="distributeDecremental.emit()"
          />
          <span class="distribution-step">
            <label for="dist-step">{{ 'template.distribution.step' | translate }}</label>
            <p-inputnumber
              [ngModel]="distributionStep"
              (ngModelChange)="distributionStepChange.emit($event)"
              name="distributionStep"
              inputId="dist-step"
              [min]="1"
              suffix="%"
              [inputStyle]="{ width: '70px' }"
            />
          </span>
        </div>
        @if (distributionError) {
          <div class="distribution-error">
            {{ distributionError | translate }}
          </div>
        }
      }

      <div class="block-list" cdkDropList (cdkDropListDropped)="blockDropped.emit($event)">
        @for (block of blocks; track block.order) {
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
                (onClick)="blockModeChange.emit({ block, mode: 'category' })"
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
                (onClick)="blockModeChange.emit({ block, mode: 'pinned' })"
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
                  (ngModelChange)="blocksChanged.emit()"
                />
                <div class="block-num">
                  <label>{{ 'template.block.min' | translate }}</label>
                  <p-inputnumber
                    [(ngModel)]="block.minExercises"
                    [name]="'min_' + block.order"
                    [min]="1"
                    [inputStyle]="{ width: '56px' }"
                    (ngModelChange)="blocksChanged.emit()"
                  />
                </div>
                <div class="block-num">
                  <label>{{ 'template.block.max' | translate }}</label>
                  <p-inputnumber
                    [(ngModel)]="block.maxExercises"
                    [name]="'max_' + block.order"
                    [min]="1"
                    [inputStyle]="{ width: '56px' }"
                    (ngModelChange)="blocksChanged.emit()"
                  />
                </div>
                <div class="block-inherit">
                  <p-checkbox
                    [(ngModel)]="block.inheritSubcategories"
                    [name]="'inherit_' + block.order"
                    [binary]="true"
                    [inputId]="'inherit_' + block.order"
                    (ngModelChange)="blocksChanged.emit()"
                  />
                  <label
                    [for]="'inherit_' + block.order"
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
                      (onClick)="clearPinnedExercise.emit(block)"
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
                  (onClick)="openExercisePicker.emit(block.order)"
                />
                @if (block.exerciseId) {
                  <p-select
                    class="block-variation-select"
                    [(ngModel)]="block.variationId"
                    [name]="'variation_' + block.order"
                    [options]="variationOptionsFor(block)"
                    optionValue="value"
                    optionLabel="label"
                    [placeholder]="
                      (block.variationId
                        ? 'template.block.variation_unavailable'
                        : 'template.block.base_exercise'
                      ) | translate
                    "
                    [ariaLabel]="'template.block.variation' | translate"
                    (ngModelChange)="blocksChanged.emit()"
                  />
                }
              </div>
            }

            <div class="duration-mode-toggle">
              <p-button
                type="button"
                label="%"
                size="small"
                [severity]="block.durationMode === 'percent' ? 'primary' : 'secondary'"
                [outlined]="block.durationMode !== 'percent'"
                [disabled]="!hasTotalDuration"
                [pTooltip]="'template.block.duration_mode.percent' | translate"
                tooltipPosition="top"
                (onClick)="blockDurationModeChange.emit({ block, mode: 'percent' })"
              />
              <p-button
                type="button"
                icon="pi pi-clock"
                size="small"
                [severity]="block.durationMode === 'fixed' ? 'primary' : 'secondary'"
                [outlined]="block.durationMode !== 'fixed'"
                [pTooltip]="'template.block.duration_mode.fixed' | translate"
                tooltipPosition="top"
                (onClick)="blockDurationModeChange.emit({ block, mode: 'fixed' })"
              />
            </div>

            <div class="block-num">
              @if (block.durationMode === 'percent') {
                <label>{{ 'template.block.duration_percent' | translate }}</label>
                <p-inputnumber
                  [ngModel]="block.durationPercent"
                  (ngModelChange)="durationPercentChange.emit({ block, value: $event })"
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
                  (secondsChange)="durationSecondsChange.emit({ block, seconds: $event })"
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
              (onClick)="removeBlock.emit(block.order)"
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
          (onClick)="addBlock.emit()"
        />
      </div>
    </fieldset>
  `,
})
export class PracticeTemplateBlockEditorComponent {
  @Input({ required: true }) blocks: TemplateBlockDraft[] = []
  @Input({ required: true }) categoryOptions: TemplateBlockOption[] = []
  /** Accepted, non-archived Variations per Exercise id (ADR-0075). */
  @Input() variationOptions: Record<string, TemplateBlockOption[]> = {}
  @Input() baseExerciseLabel = ''
  @Input() hasTotalDuration = false
  @Input() percentageOk = false
  @Input() formattedTotalPercent = '0'
  @Input() percentBlockCount = 0
  @Input() distributionStep = 5
  @Input() distributionError: string | null = null

  @Output() readonly distributionStepChange = new EventEmitter<number>()
  @Output() readonly distributeUniform = new EventEmitter<void>()
  @Output() readonly distributeIncremental = new EventEmitter<void>()
  @Output() readonly distributeDecremental = new EventEmitter<void>()
  @Output() readonly blockDropped = new EventEmitter<CdkDragDrop<TemplateBlockDraft[]>>()
  @Output() readonly blockModeChange = new EventEmitter<{
    block: TemplateBlockDraft
    mode: TemplateBlockMode
  }>()
  @Output() readonly blockDurationModeChange = new EventEmitter<{
    block: TemplateBlockDraft
    mode: TemplateBlockDurationMode
  }>()
  @Output() readonly durationPercentChange = new EventEmitter<{
    block: TemplateBlockDraft
    value: number | null
  }>()
  @Output() readonly durationSecondsChange = new EventEmitter<{
    block: TemplateBlockDraft
    seconds: number
  }>()
  @Output() readonly blocksChanged = new EventEmitter<void>()
  @Output() readonly clearPinnedExercise = new EventEmitter<TemplateBlockDraft>()
  @Output() readonly openExercisePicker = new EventEmitter<number>()
  @Output() readonly removeBlock = new EventEmitter<number>()
  @Output() readonly addBlock = new EventEmitter<void>()

  variationOptionsFor(block: TemplateBlockDraft): { value: string | null; label: string }[] {
    return [
      { value: null, label: this.baseExerciseLabel },
      ...(this.variationOptions[block.exerciseId ?? ''] ?? []),
    ]
  }
}
