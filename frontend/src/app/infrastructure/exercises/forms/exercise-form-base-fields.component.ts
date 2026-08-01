import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Accordion, AccordionContent, AccordionHeader, AccordionPanel } from 'primeng/accordion'
import { DatePicker } from 'primeng/datepicker'
import { FloatLabel } from 'primeng/floatlabel'
import { InputNumber } from 'primeng/inputnumber'
import { BpmInputComponent } from '../../shared/bpm-input.component'
import { InputText } from 'primeng/inputtext'
import { Panel } from 'primeng/panel'
import { Rating } from 'primeng/rating'
import { Select } from 'primeng/select'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { Tooltip } from 'primeng/tooltip'
import { TreeSelect } from 'primeng/treeselect'
import type { TreeNode } from 'primeng/api'
import { CategoryService } from '../../../application/category.service'
import { MetronomePresetService } from '../../../application/metronome-preset.service'
import { ExerciseAttachmentPanelComponent } from '../exercise-attachment-panel.component'
import { ExerciseBooksSectionComponent } from '../exercise-books-section.component'
import type { Exercise } from '../../../domain/exercise'
import type { MetronomePreset } from '../../../domain/metronome-preset'
import { SuccessCriterionFieldComponent } from './success-criterion-field.component'
import { findNodesByIds, toTreeNodes } from './exercise-form-base.utils'
import { RichTextEditorComponent } from '../../shared/rich-text-editor.component'
import { isToggleSwitchTarget } from '../../shared/toggle-switch.util'
import { TreeSelectReliableCloseDirective } from '../../shared/tree-select-reliable-close.directive'

@Component({
  selector: 'app-exercise-form-base-fields',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    Panel,
    FloatLabel,
    InputText,
    Rating,
    TreeSelect,
    TreeSelectReliableCloseDirective,
    InputNumber,
    BpmInputComponent,
    Accordion,
    AccordionPanel,
    AccordionHeader,
    AccordionContent,
    Select,
    ToggleSwitch,
    Tooltip,
    DatePicker,
    ExerciseAttachmentPanelComponent,
    ExerciseBooksSectionComponent,
    SuccessCriterionFieldComponent,
    RichTextEditorComponent,
  ],
  styles: [
    `
      .base-fields {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 16px 0;
      }

      .fields-compact-row {
        display: grid;
        grid-template-columns: auto auto auto 1fr;
        gap: 16px;
        align-items: end;
      }

      .fields-advanced-row {
        display: grid;
        grid-template-columns: 180px auto auto auto auto;
        gap: 16px;
        align-items: start;
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .field--grow {
        min-width: 0;
      }

      @media (max-width: 767px) {
        .fields-compact-row,
        .fields-advanced-row {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  template: `
    <p-panel [toggleable]="true" [collapsed]="false">
      <ng-template #header>
        <span class="panel-header-name">{{
          panelHeaderName || ('exercise.field.name_placeholder' | translate)
        }}</span>
      </ng-template>

      <div class="base-fields">
        <!-- Nombre -->
        <div class="field">
          <label for="field-name">{{ 'exercise.field.name' | translate }}</label>
          <input
            pInputText
            id="field-name"
            [formControl]="ctrl('name')"
            (blur)="touched.emit()"
            style="width: 100%"
          />
        </div>

        <!-- Dificultad + BPM + Categorías -->
        <div class="fields-compact-row">
          <div class="field">
            <label for="field-difficulty">{{ 'exercise.field.difficulty' | translate }}</label>
            <p-rating id="field-difficulty" [formControl]="ctrl('difficulty')" [stars]="5" />
          </div>

          <div class="field">
            <label for="field-bpm">{{ 'exercise.field.bpm' | translate }}</label>
            <app-bpm-input inputId="field-bpm" [formControl]="ctrl('bpm')" />
          </div>

          <div class="field">
            <label for="field-metronome-preset">{{
              'exercise.field.metronome_preset' | translate
            }}</label>
            <p-select
              id="field-metronome-preset"
              [options]="metronomePresets()"
              [formControl]="ctrl('metronomePresetId')"
              optionLabel="name"
              optionValue="id"
              [showClear]="true"
              [placeholder]="'exercise.field.metronome_preset_placeholder' | translate"
              styleClass="w-full"
            />
          </div>

          <div class="field field--grow">
            <label for="field-categories">{{ 'exercise.field.categories' | translate }}</label>
            <p-treeselect
              appTreeSelectReliableClose
              id="field-categories"
              [options]="categoryTreeNodes()"
              [formControl]="ctrl('categoryIds')"
              selectionMode="multiple"
              display="chip"
              [placeholder]="'exercise.field.categories_placeholder' | translate"
              styleClass="w-full"
            />
          </div>
        </div>

        <!-- Criterio de éxito -->
        <app-success-criterion-field
          [formControl]="ctrl('successCriteria')"
          (touched)="touched.emit()"
        />

        <!-- Instrucciones -->
        <div class="field">
          <label for="field-instructions">{{ 'exercise.field.instructions' | translate }}</label>
          <app-rich-text-editor
            id="field-instructions"
            [formControl]="ctrl('instructions')"
            height="180px"
          />
        </div>

        <!-- Instructions Gate (ADR-0068) -->
        <div class="field" (click)="onInstructionsGateToggleRowClick($event)">
          <label>{{ 'exercise.field.instructions_gate_recommended' | translate }}</label>
          <span
            [pTooltip]="
              hasInstructions()
                ? null
                : ('exercise.field.instructions_gate_disabled_hint' | translate)
            "
          >
            <p-toggleswitch
              id="field-instructions-gate"
              [formControl]="ctrl('instructionsGateRecommended')"
              [disabled]="!hasInstructions()"
            />
          </span>
        </div>

        <!-- Opciones avanzadas -->
        <p-accordion [value]="null">
          <p-accordion-panel value="advanced">
            <p-accordion-header>{{ 'exercise.section.advanced' | translate }}</p-accordion-header>
            <p-accordion-content>
              <div style="display: flex; flex-direction: column; gap: 16px; margin-top: 16px;">
                <div class="fields-advanced-row">
                  <div class="field">
                    <label for="field-priority">{{
                      'exercise.field.manual_priority' | translate
                    }}</label>
                    <p-select
                      id="field-priority"
                      [options]="priorityOptions"
                      [formControl]="ctrl('manualPriority')"
                      optionLabel="label"
                      optionValue="value"
                      [showClear]="true"
                      styleClass="w-full"
                    >
                      <ng-template #selectedItem let-opt>
                        <span [style.color]="opt.color"
                          >{{ opt.icon }} {{ opt.label | translate }}</span
                        >
                      </ng-template>
                      <ng-template #item let-opt>
                        <span [style.color]="opt.color"
                          >{{ opt.icon }} {{ opt.label | translate }}</span
                        >
                      </ng-template>
                    </p-select>
                  </div>

                  <div class="field" (click)="onFavoriteToggleRowClick($event)">
                    <label>{{ 'exercise.field.favorite' | translate }}</label>
                    <p-toggleswitch [formControl]="ctrl('favorite')" />
                  </div>

                  <div class="field" (click)="onWarmupToggleRowClick($event)">
                    <label>{{ 'exercise.field.is_warmup' | translate }}</label>
                    <p-toggleswitch [formControl]="ctrl('isWarmup')" />
                  </div>

                  <div class="field">
                    <label for="field-intensity">{{
                      'exercise.field.physical_intensity' | translate
                    }}</label>
                    <p-inputnumber
                      id="field-intensity"
                      [formControl]="ctrl('physicalIntensity')"
                      [showButtons]="true"
                      buttonLayout="stacked"
                      [step]="1"
                      [min]="0"
                      [max]="5"
                      [suffix]="' / 5'"
                      [inputStyle]="{ width: '52px' }"
                    />
                    <span style="font-size: var(--text-xs); color: var(--text-color-secondary)">
                      {{ physicalIntensityLabel() }}
                    </span>
                  </div>

                  <div class="field">
                    <label for="field-temporary-block">{{
                      'exercise.field.temporary_block_until' | translate
                    }}</label>
                    <p-datepicker
                      id="field-temporary-block"
                      [formControl]="ctrl('temporaryBlockUntil')"
                      [minDate]="today"
                      dateFormat="dd/mm/yy"
                      appendTo="body"
                      [inputStyle]="{ width: '110px' }"
                    />
                  </div>
                </div>

                <p-floatlabel>
                  <input
                    pInputText
                    id="field-url"
                    type="url"
                    [formControl]="ctrl('url')"
                    style="width: 100%"
                  />
                  <label for="field-url">{{ 'exercise.field.url' | translate }}</label>
                </p-floatlabel>
              </div>
            </p-accordion-content>
          </p-accordion-panel>
        </p-accordion>

        <!-- Libros -->
        <app-exercise-books-section #bookRefsPanel [exerciseId]="exerciseId" />

        <!-- Adjuntos -->
        <div class="field">
          <label>{{ 'exercise.section.attachments' | translate }}</label>
          <app-exercise-attachment-panel #attachmentPanel [exerciseId]="exerciseId" />
        </div>
      </div>
    </p-panel>
  `,
})
export class ExerciseFormBaseFieldsComponent implements OnInit {
  @Input({ required: true }) form!: FormGroup
  @Input() exerciseId: string | null = null
  @Output() readonly touched = new EventEmitter<void>()

  @ViewChild('attachmentPanel') private readonly attachmentPanel?: ExerciseAttachmentPanelComponent
  @ViewChild('bookRefsPanel') private readonly bookRefsPanel?: ExerciseBooksSectionComponent

  private readonly categoryService = inject(CategoryService)
  private readonly metronomePresetService = inject(MetronomePresetService)
  private readonly t = inject(TranslateService)
  private readonly _exerciseToFill = signal<Exercise | null>(null)
  readonly categoryTreeNodes = signal<TreeNode[]>([])
  readonly metronomePresets = signal<MetronomePreset[]>([])

  readonly today = new Date()

  readonly priorityOptions = [
    {
      value: 'low',
      label: 'exercise.priority.low',
      icon: '▼',
      color: 'var(--text-color-secondary)',
    },
    { value: 'normal', label: 'exercise.priority.normal', icon: '▬', color: 'var(--text-color)' },
    { value: 'high', label: 'exercise.priority.high', icon: '▲', color: 'var(--warning-color)' },
  ]

  // Populated from ngOnInit (not a field initializer / constructor) — `form`
  // is an @Input, not yet bound at construction time; toSignal() itself
  // needs an injection context anyway, which lifecycle hooks provide.
  readonly instructionsValue = signal<string | null>(null)

  constructor() {
    effect(() => {
      const ex = this._exerciseToFill()
      const nodes = this.categoryTreeNodes()
      if (ex && nodes.length > 0) {
        this.doFill(ex, nodes)
      }
    })

    // ADR-0068: the invalid combination (instructionsGateRecommended: true
    // with empty instructions) must never be reachable — if instructions
    // gets cleared after the flag was enabled, force it back off instead of
    // leaving a stale true value the [disabled] toggle can no longer touch.
    effect(() => {
      if (!this.hasInstructions() && this.ctrl('instructionsGateRecommended')?.value) {
        this.ctrl('instructionsGateRecommended').setValue(false)
      }
    })
  }

  // Stripped-text check, not the `!html || html === '<p><br></p>'` idiom
  // used elsewhere for "is this rich-text field empty" (exercise-form,
  // variation-form, success-criterion-field, template-form-page,
  // checklist-template-form-page) — verified via a real browser that
  // clearing an already-populated p-editor can also settle on `<p></p>`
  // (no `<br>`), which that exact-match idiom misses, silently leaving
  // instructionsGateRecommended stuck true with nothing to gate on.
  readonly hasInstructions = computed(() => {
    const v = this.instructionsValue()
    if (!v) return false
    return v.replace(/<[^>]*>/g, '').trim().length > 0
  })

  get panelHeaderName(): string {
    return ((this.form?.get('name')?.value as string) ?? '').trim()
  }

  @Input() set exerciseToFill(ex: Exercise | null) {
    this._exerciseToFill.set(ex)
  }

  async ngOnInit(): Promise<void> {
    const cats = await this.categoryService.getAll()
    this.categoryTreeNodes.set(toTreeNodes(cats))
    this.metronomePresets.set(await this.metronomePresetService.getAll())

    this.instructionsValue.set(this.ctrl('instructions').value as string | null)
    this.ctrl('instructions').valueChanges.subscribe((v) => this.instructionsValue.set(v))
  }

  ctrl(name: string): FormControl {
    return this.form.get(name) as FormControl
  }

  onFavoriteToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    const c = this.ctrl('favorite')
    c.setValue(!c.value)
  }

  onWarmupToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    const c = this.ctrl('isWarmup')
    c.setValue(!c.value)
  }

  onInstructionsGateToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    if (!this.hasInstructions()) return // disabled — row-click must not bypass that
    const c = this.ctrl('instructionsGateRecommended')
    c.setValue(!c.value)
  }

  physicalIntensityLabel(): string {
    const val = (this.ctrl('physicalIntensity')?.value as number) ?? 3
    const key = `exercise.physical_intensity.${val}`
    return this.t.instant(key)
  }

  getStagedFiles(): File[] {
    return this.attachmentPanel?.getStagedFiles() ?? []
  }

  getBufferedBookRefs(): Array<{ bookId: string; pages: string | null; notes: string | null }> {
    return this.bookRefsPanel?.getBufferedRefs() ?? []
  }

  private doFill(ex: Exercise, nodes: TreeNode[]): void {
    const selected = findNodesByIds(nodes, new Set(ex.categories.map((c) => c.id)))
    this.ctrl('name').setValue(ex.name)
    this.ctrl('difficulty').setValue(ex.difficulty)
    this.ctrl('categoryIds').setValue(selected)
    this.ctrl('bpm').setValue(ex.bpm)
    this.ctrl('successCriteria').setValue(
      ex.successCriteria ?? { version: 1, type: 'free', content: null },
    )
    this.ctrl('url').setValue(ex.url)
    this.ctrl('instructions').setValue(ex.instructions)
    this.ctrl('instructionsGateRecommended').setValue(ex.instructionsGateRecommended ?? false)
    this.ctrl('manualPriority').setValue(ex.manualPriority)
    this.ctrl('favorite').setValue(ex.favorite)
    this.ctrl('temporaryBlockUntil').setValue(
      ex.temporaryBlockUntil ? new Date(ex.temporaryBlockUntil) : null,
    )
    this.ctrl('physicalIntensity').setValue(ex.physicalIntensity ?? 3)
    this.ctrl('isWarmup').setValue(ex.isWarmup ?? false)
    this.ctrl('metronomePresetId').setValue(ex.metronomePresetId ?? null)
  }
}
