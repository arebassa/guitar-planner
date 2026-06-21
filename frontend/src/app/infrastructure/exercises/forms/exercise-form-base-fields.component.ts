import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core'
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Accordion, AccordionContent, AccordionHeader, AccordionPanel } from 'primeng/accordion'
import { Card } from 'primeng/card'
import { DatePicker } from 'primeng/datepicker'
import { Editor } from 'primeng/editor'
import { FloatLabel } from 'primeng/floatlabel'
import { InputNumber } from 'primeng/inputnumber'
import { InputText } from 'primeng/inputtext'
import { SelectButton } from 'primeng/selectbutton'
import { Textarea } from 'primeng/textarea'
import { ToggleButton } from 'primeng/togglebutton'
import { TreeSelect } from 'primeng/treeselect'
import type { TreeNode } from 'primeng/api'
import { CategoryService } from '../../../application/category.service'
import { ExerciseAttachmentPanelComponent } from '../exercise-attachment-panel.component'
import type { Exercise } from '../../../domain/exercise'
import { findNodesByIds, toTreeNodes } from './exercise-form-base.utils'

@Component({
  selector: 'app-exercise-form-base-fields',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    Card,
    FloatLabel,
    InputText,
    SelectButton,
    TreeSelect,
    InputNumber,
    Textarea,
    Editor,
    Accordion,
    AccordionPanel,
    AccordionHeader,
    AccordionContent,
    ToggleButton,
    DatePicker,
    ExerciseAttachmentPanelComponent,
  ],
  styles: [
    `
      .fields-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
      @media (max-width: 767px) {
        .fields-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  template: `
    <!-- Section 1: Identificación -->
    <p-card [header]="'exercise.section.identification' | translate">
      <div style="display: flex; flex-direction: column; gap: 16px;">
        <p-floatlabel>
          <input
            pInputText
            id="field-name"
            [formControl]="ctrl('name')"
            (blur)="touched.emit()"
            style="width: 100%"
          />
          <label for="field-name">{{ 'exercise.field.name' | translate }}</label>
        </p-floatlabel>

        <div class="fields-grid">
          <div class="field">
            <label for="field-difficulty">{{ 'exercise.field.difficulty' | translate }}</label>
            <p-selectbutton
              id="field-difficulty"
              [options]="difficultyOptions"
              [formControl]="ctrl('difficulty')"
            />
          </div>

          <div class="field">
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
      </div>
    </p-card>

    <!-- Section 2: Propiedades -->
    <p-card [header]="'exercise.section.properties' | translate">
      <div style="display: flex; flex-direction: column; gap: 16px;">
        <div class="fields-grid">
          <div class="field">
            <label for="field-bpm">{{ 'exercise.field.bpm' | translate }}</label>
            <p-inputnumber
              id="field-bpm"
              [formControl]="ctrl('bpm')"
              [showButtons]="true"
              buttonLayout="stacked"
              [step]="5"
              [min]="20"
              [max]="300"
              suffix=" bpm"
            />
          </div>
        </div>

        <p-floatlabel>
          <textarea
            pInputTextarea
            id="field-success-criterion"
            [formControl]="ctrl('successCriterion')"
            [rows]="2"
            [autoResize]="true"
            style="width: 100%"
          ></textarea>
          <label for="field-success-criterion">{{
            'exercise.field.success_criterion' | translate
          }}</label>
        </p-floatlabel>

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

        <div class="field">
          <label for="field-notes">{{ 'exercise.field.notes' | translate }}</label>
          <p-editor id="field-notes" [formControl]="ctrl('notes')" [style]="{ height: '120px' }">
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
      </div>
    </p-card>

    <!-- Section 3: Avanzado (collapsible) -->
    <p-accordion [value]="null">
      <p-accordion-panel value="advanced">
        <p-accordion-header>{{ 'exercise.section.advanced' | translate }}</p-accordion-header>
        <p-accordion-content>
          <div class="fields-grid" style="margin-top: 16px;">
            <div class="field">
              <label for="field-manual-priority">{{
                'exercise.field.manual_priority' | translate
              }}</label>
              <p-selectbutton
                id="field-manual-priority"
                [options]="priorityOptions"
                [formControl]="ctrl('manualPriority')"
              >
                <ng-template #item let-opt>{{ opt.label | translate }}</ng-template>
              </p-selectbutton>
            </div>

            <p-togglebutton
              id="field-favorite"
              [formControl]="ctrl('favorite')"
              [onLabel]="'exercise.field.favorite_on' | translate"
              [offLabel]="'exercise.field.favorite_off' | translate"
              onIcon="pi pi-heart-fill"
              offIcon="pi pi-heart"
            />

            <p-floatlabel>
              <p-datepicker
                id="field-temporary-block"
                [formControl]="ctrl('temporaryBlockUntil')"
                [minDate]="today"
                dateFormat="dd/mm/yy"
                appendTo="body"
              />
              <label for="field-temporary-block">{{
                'exercise.field.temporary_block_until' | translate
              }}</label>
            </p-floatlabel>
          </div>
        </p-accordion-content>
      </p-accordion-panel>
    </p-accordion>

    <!-- Section 4: Adjuntos -->
    <p-card [header]="'exercise.section.attachments' | translate">
      <app-exercise-attachment-panel #attachmentPanel [exerciseId]="exerciseId" />
    </p-card>
  `,
})
export class ExerciseFormBaseFieldsComponent implements OnInit {
  @Input({ required: true }) form!: FormGroup
  @Input() exerciseId: string | null = null
  @Output() readonly touched = new EventEmitter<void>()

  @ViewChild('attachmentPanel') private readonly attachmentPanel?: ExerciseAttachmentPanelComponent

  private readonly categoryService = inject(CategoryService)
  private readonly _exerciseToFill = signal<Exercise | null>(null)
  readonly categoryTreeNodes = signal<TreeNode[]>([])

  readonly today = new Date()

  readonly difficultyOptions = [1, 2, 3, 4, 5].map((n) => ({ label: String(n), value: n }))
  readonly priorityOptions = [
    { label: 'exercise.priority.low', value: 'low' },
    { label: 'exercise.priority.normal', value: 'normal' },
    { label: 'exercise.priority.high', value: 'high' },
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

  getStagedFiles(): File[] {
    return this.attachmentPanel?.getStagedFiles() ?? []
  }

  private doFill(ex: Exercise, nodes: TreeNode[]): void {
    const selected = findNodesByIds(nodes, new Set(ex.categories.map((c) => c.id)))
    this.ctrl('name').setValue(ex.name)
    this.ctrl('difficulty').setValue(ex.difficulty)
    this.ctrl('categoryIds').setValue(selected)
    this.ctrl('bpm').setValue(ex.bpm)
    this.ctrl('successCriterion').setValue(ex.description)
    this.ctrl('url').setValue(ex.url)
    this.ctrl('notes').setValue(ex.notes)
    this.ctrl('manualPriority').setValue(ex.manualPriority)
    this.ctrl('favorite').setValue(ex.favorite)
    this.ctrl('temporaryBlockUntil').setValue(
      ex.temporaryBlockUntil ? new Date(ex.temporaryBlockUntil) : null,
    )
  }
}
