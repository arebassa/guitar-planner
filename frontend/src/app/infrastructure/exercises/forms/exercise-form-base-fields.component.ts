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
import { Editor } from 'primeng/editor'
import { FloatLabel } from 'primeng/floatlabel'
import { InputNumber } from 'primeng/inputnumber'
import { BpmInputComponent } from '../../shared/bpm-input.component'
import { InputText } from 'primeng/inputtext'
import { Panel } from 'primeng/panel'
import { Rating } from 'primeng/rating'
import { Select } from 'primeng/select'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { TreeSelect } from 'primeng/treeselect'
import type { TreeNode } from 'primeng/api'
import { CategoryService } from '../../../application/category.service'
import { ExerciseAttachmentPanelComponent } from '../exercise-attachment-panel.component'
import { ExerciseBooksSectionComponent } from '../exercise-books-section.component'
import type { Exercise } from '../../../domain/exercise'
import { SuccessCriterionFieldComponent } from './success-criterion-field.component'
import { findNodesByIds, toTreeNodes } from './exercise-form-base.utils'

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
    InputNumber,
    BpmInputComponent,
    Editor,
    Accordion,
    AccordionPanel,
    AccordionHeader,
    AccordionContent,
    Select,
    ToggleSwitch,
    DatePicker,
    ExerciseAttachmentPanelComponent,
    ExerciseBooksSectionComponent,
    SuccessCriterionFieldComponent,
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
        grid-template-columns: auto auto 1fr;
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

          <div class="field field--grow">
            <label for="field-categories">{{ 'exercise.field.categories' | translate }}</label>
            <p-treeselect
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
          <p-editor
            id="field-instructions"
            [formControl]="ctrl('instructions')"
            [style]="{ height: '180px' }"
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

                  <div class="field">
                    <label for="field-favorite">{{ 'exercise.field.favorite' | translate }}</label>
                    <p-toggleswitch id="field-favorite" [formControl]="ctrl('favorite')" />
                  </div>

                  <div class="field">
                    <label for="field-warmup">{{ 'exercise.field.is_warmup' | translate }}</label>
                    <p-toggleswitch id="field-warmup" [formControl]="ctrl('isWarmup')" />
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
  private readonly t = inject(TranslateService)
  private readonly _exerciseToFill = signal<Exercise | null>(null)
  readonly categoryTreeNodes = signal<TreeNode[]>([])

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

  constructor() {
    effect(() => {
      const ex = this._exerciseToFill()
      const nodes = this.categoryTreeNodes()
      if (ex && nodes.length > 0) {
        this.doFill(ex, nodes)
      }
    })
  }

  get panelHeaderName(): string {
    return ((this.form?.get('name')?.value as string) ?? '').trim()
  }

  @Input() set exerciseToFill(ex: Exercise | null) {
    this._exerciseToFill.set(ex)
  }

  async ngOnInit(): Promise<void> {
    const cats = await this.categoryService.getAll()
    this.categoryTreeNodes.set(toTreeNodes(cats))
  }

  ctrl(name: string): FormControl {
    return this.form.get(name) as FormControl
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
    this.ctrl('manualPriority').setValue(ex.manualPriority)
    this.ctrl('favorite').setValue(ex.favorite)
    this.ctrl('temporaryBlockUntil').setValue(
      ex.temporaryBlockUntil ? new Date(ex.temporaryBlockUntil) : null,
    )
    this.ctrl('physicalIntensity').setValue(ex.physicalIntensity ?? 3)
    this.ctrl('isWarmup').setValue(ex.isWarmup ?? false)
  }
}
