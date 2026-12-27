import { Component, OnInit, ViewChild, computed, inject, signal } from '@angular/core'
import { FormsModule, NgForm } from '@angular/forms'
import { Router, ActivatedRoute } from '@angular/router'
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop'
import { TranslateService, TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Checkbox } from 'primeng/checkbox'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { Message } from 'primeng/message'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { ValidationSummaryComponent, ValidationItem } from '../shared/validation-summary.component'
import {
  ExercisePickerDialogComponent,
  type ExercisePickerResult,
} from '../shared/exercise-picker-dialog.component'
import {
  PracticeTemplateBlockEditorComponent,
  type TemplateBlockDraft,
  type TemplateBlockOption,
} from './practice-template-block-editor.component'
import { CategoryService } from '../../application/category.service'
import { VariationService } from '../../application/variation.service'
import { TemplateService, type CreateTemplateInput } from '../../application/template.service'
import type { CategoryTreeNode } from '../../domain/category'
import type { BlockDurationMode, BlockInput, BlockMode } from '../../domain/template'
import { RichTextEditorComponent } from '../shared/rich-text-editor.component'

@Component({
  selector: 'app-template-form-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    InputText,
    InputNumber,
    Checkbox,
    Button,
    Tooltip,
    Message,
    Toast,
    ValidationSummaryComponent,
    ExercisePickerDialogComponent,
    PracticeTemplateBlockEditorComponent,
    RichTextEditorComponent,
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
      .derived-total-hint {
        color: var(--text-secondary);
        font-size: 0.85rem;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .sticky-header__bar {
          padding: 12px 16px;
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
            <app-rich-text-editor [(ngModel)]="description" name="description" height="110px" />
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

            <div class="field">
              <label>{{ 'template.long_rest_duration' | translate }}</label>
              <p-inputnumber
                [(ngModel)]="longRestDurationSeconds"
                name="longRestDurationSeconds"
                inputId="longRestDurationSeconds"
                [min]="1"
              />
              <span class="derived-total-hint">{{ 'template.long_rest_hint' | translate }}</span>
            </div>
          }

          <div class="field">
            <label>{{ 'template.pre_start_countdown' | translate }}</label>
            <p-inputnumber
              [(ngModel)]="preStartCountdownSeconds"
              name="preStartCountdownSeconds"
              [min]="0"
              [max]="10"
            />
            <span class="derived-total-hint">{{
              'template.pre_start_countdown_hint' | translate
            }}</span>
          </div>

          <app-practice-template-block-editor
            [blocks]="blocks()"
            [variationOptions]="variationOptions()"
            [baseExerciseLabel]="'template.block.base_exercise' | translate"
            [categoryOptions]="categoryOptions"
            [hasTotalDuration]="hasTotalDuration()"
            [percentageOk]="percentageOk()"
            [formattedTotalPercent]="formatPercent(totalPercent())"
            [percentBlockCount]="percentBlocks().length"
            [(distributionStep)]="distributionStep"
            [distributionError]="distributionError()"
            (distributeUniform)="distributeUniform()"
            (distributeIncremental)="distributeIncremental()"
            (distributeDecremental)="distributeDecremental()"
            (blockDropped)="onDrop($event)"
            (blockModeChange)="setBlockMode($event.block, $event.mode)"
            (blockDurationModeChange)="setBlockDurationMode($event.block, $event.mode)"
            (durationPercentChange)="onPercentChange($event.block, $event.value)"
            (durationSecondsChange)="onDurationChange($event.block, $event.seconds)"
            (blocksChanged)="markBlocksChanged()"
            (clearPinnedExercise)="clearPinnedExercise($event)"
            (openExercisePicker)="openExercisePicker($event)"
            (removeBlock)="removeBlock($event)"
            (addBlock)="addBlock()"
          />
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
  private readonly variationSvc = inject(VariationService)
  readonly variationOptions = signal<Record<string, { value: string; label: string }[]>>({})
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)
  private _initialized = false

  flatCategories: CategoryTreeNode[] = []
  categoryOptions: TemplateBlockOption[] = []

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
  longRestDurationSeconds: number | null = null
  preStartCountdownSeconds = 0

  distributionStep = 5

  readonly blocks = signal<TemplateBlockDraft[]>([])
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
      this.longRestDurationSeconds = t.longRestDurationSeconds
      this.preStartCountdownSeconds = t.preStartCountdownSeconds
      this.blocks.set(
        t.blocks.map((b) => ({
          mode: b.mode,
          categoryId: b.categoryId ?? this.flatCategories[0]?.id ?? '',
          exerciseId: b.exerciseId,
          exerciseName: b.exerciseName,
          variationId: b.variationId,
          durationMode: b.durationMode ?? 'percent',
          durationPercent: b.durationPercent ?? 0,
          durationSeconds: b.durationSeconds ?? null,
          minExercises: b.minExercises,
          maxExercises: b.maxExercises,
          inheritSubcategories: b.inheritSubcategories,
          order: b.order,
        })),
      )
      await Promise.all(t.blocks.map((b) => this.loadVariationOptions(b.exerciseId)))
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
        variationId: null,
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

  onDrop(event: CdkDragDrop<TemplateBlockDraft[]>): void {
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

  onPercentChange(block: TemplateBlockDraft, value: number | null): void {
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

  setBlockDurationMode(block: TemplateBlockDraft, mode: BlockDurationMode): void {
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

  onDurationChange(block: TemplateBlockDraft, seconds: number): void {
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

  setBlockMode(block: TemplateBlockDraft, mode: BlockMode): void {
    if (block.mode === mode) return
    block.mode = mode
    this.onBlockModeChange(block)
  }

  onBlockModeChange(block: TemplateBlockDraft): void {
    if (block.mode === 'pinned') {
      block.exerciseId = null
      block.exerciseName = null
      block.variationId = null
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
      block.variationId = null
      void this.loadVariationOptions(result.id)
      this.markBlocksChanged()
    }
  }

  private async loadVariationOptions(exerciseId: string | null): Promise<void> {
    if (!exerciseId) return
    try {
      const variations = await this.variationSvc.getAll(exerciseId)
      const options = variations
        .filter((v) => v.state === 'accepted' && !v.archived)
        .map((v) => ({ value: v.id, label: v.name }))
      this.variationOptions.update((all) => ({ ...all, [exerciseId]: options }))
    } catch {
      // Leaves only "Ejercicio base" on offer; the backend still validates.
    }
  }

  clearPinnedExercise(block: TemplateBlockDraft): void {
    block.exerciseId = null
    block.exerciseName = null
    block.variationId = null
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
      longRestDurationSeconds: this.longRestDurationSeconds,
      preStartCountdownSeconds: this.preStartCountdownSeconds,
      blocks: this.blocks().map(
        (b): BlockInput => ({
          mode: b.mode,
          categoryId: b.mode === 'category' ? b.categoryId : null,
          exerciseId: b.mode === 'pinned' ? b.exerciseId : null,
          variationId: b.mode === 'pinned' ? b.variationId : null,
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
