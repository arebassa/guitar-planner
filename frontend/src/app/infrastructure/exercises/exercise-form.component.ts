import {
  Component,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  inject,
  signal,
} from '@angular/core'
import { FormsModule, NgForm } from '@angular/forms'
import { TranslateService, TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Select } from 'primeng/select'
import { Checkbox } from 'primeng/checkbox'
import { Button } from 'primeng/button'
import { Editor } from 'primeng/editor'
import { Tooltip } from 'primeng/tooltip'
import { ValidationSummaryComponent, ValidationItem } from '../shared/validation-summary.component'
import { ExerciseAttachmentPanelComponent } from './exercise-attachment-panel.component'
import { CatalogService } from '../../application/catalog.service'
import type { CatalogEntry } from '../../application/catalog.service'
import type { CategoryTreeNode } from '../../domain/category'
import type { CreateExerciseInput } from '../../application/exercise.service'
import type { Exercise } from '../../domain/exercise'

interface SelectOption {
  value: string
  labelKey: string
}

@Component({
  selector: 'app-exercise-form',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    InputText,
    InputNumber,
    Select,
    Checkbox,
    Button,
    Editor,
    Tooltip,
    ValidationSummaryComponent,
    ExerciseAttachmentPanelComponent,
  ],
  styles: [
    `
      .form-title {
        font-size: 1.15rem;
        font-weight: 700;
        color: var(--text);
        margin: 0 0 20px 0;
      }
      .grid2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }
      .rep-fieldset {
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 14px 16px;
        margin-top: 4px;
        background: var(--primary-pale);
      }
      .rep-fieldset legend {
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--primary-dark);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        padding: 0 6px;
      }
      .category-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-top: 6px;
      }
      .cat-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .form-actions {
        display: flex;
        gap: 10px;
        justify-content: flex-end;
        margin-top: 24px;
        padding-top: 16px;
        border-top: 1px solid var(--border);
      }
      .staged-section {
        margin-top: 20px;
        padding-top: 16px;
        border-top: 1px solid var(--border);
      }
      .staged-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
      }
      .staged-title {
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--text);
        margin: 0;
      }
      .staged-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .staged-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 6px 8px;
        border: 1px solid var(--border);
        border-radius: var(--radius);
        background: var(--surface);
      }
      .staged-preview {
        width: 40px;
        height: 40px;
        object-fit: cover;
        border-radius: 4px;
        flex-shrink: 0;
      }
      .staged-icon {
        width: 40px;
        height: 40px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.3rem;
        flex-shrink: 0;
      }
      .staged-info {
        flex: 1;
        min-width: 0;
      }
      .staged-name {
        font-size: 0.88rem;
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .staged-meta {
        font-size: 0.76rem;
        color: var(--text-muted);
      }
      .staged-empty {
        font-size: 0.85rem;
        color: var(--text-muted);
        font-style: italic;
      }
    `,
  ],
  template: `
    <div class="card">
      <h2 class="form-title">
        {{ (exerciseToEdit ? 'exercise.edit' : 'exercise.new') | translate }}
      </h2>

      <form (ngSubmit)="submit()">
        <div class="field" style="margin-bottom:12px">
          <label>{{ 'exercise.type' | translate }}</label>
          <p-select
            [(ngModel)]="type"
            name="type"
            [options]="typeOptions"
            optionValue="value"
            (onChange)="onTypeChange($event.value)"
          >
            <ng-template #selectedItem let-opt>{{ opt.labelKey | translate }}</ng-template>
            <ng-template #item let-opt>{{ opt.labelKey | translate }}</ng-template>
          </p-select>
        </div>

        <div class="field" style="margin-bottom:12px">
          <label>{{ 'exercise.name' | translate }}</label>
          <input
            pInputText
            [(ngModel)]="name"
            name="name"
            id="field-ex-name"
            required
            style="width:100%"
          />
        </div>

        <div class="field" style="margin-bottom:12px">
          <label>{{ 'exercise.description' | translate }}</label>
          <p-editor [(ngModel)]="description" name="description" [style]="{ height: '140px' }">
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

        <div class="grid2" style="margin-bottom:12px">
          <div class="field">
            <label>{{ 'exercise.difficulty' | translate }} (1–5)</label>
            <p-inputnumber
              [(ngModel)]="difficulty"
              name="difficulty"
              inputId="field-ex-difficulty"
              [min]="1"
              [max]="5"
              required
            />
          </div>
          <div class="field">
            <label>{{ 'exercise.bpm' | translate }}</label>
            <p-inputnumber
              [(ngModel)]="bpm"
              name="bpm"
              [showButtons]="true"
              buttonLayout="horizontal"
              [step]="5"
              [min]="20"
              incrementButtonIcon="pi pi-plus"
              decrementButtonIcon="pi pi-minus"
            />
          </div>
        </div>

        <div class="field" style="margin-bottom:12px">
          <label>{{ 'exercise.url' | translate }}</label>
          <input
            pInputText
            [(ngModel)]="url"
            name="url"
            style="width:100%"
            [placeholder]="'exercise.url_placeholder' | translate"
          />
        </div>

        <div class="field" style="margin-bottom:12px">
          <label>{{ 'exercise.manual_priority' | translate }}</label>
          <p-select
            [(ngModel)]="manualPriority"
            name="manualPriority"
            [options]="priorityOptions"
            optionValue="value"
          >
            <ng-template #selectedItem let-opt>{{ opt.labelKey | translate }}</ng-template>
            <ng-template #item let-opt>{{ opt.labelKey | translate }}</ng-template>
          </p-select>
        </div>

        <div class="field" style="margin-bottom:12px">
          <p-checkbox [(ngModel)]="favorite" name="favorite" [binary]="true" inputId="fav" />
          <label for="fav" style="margin-left:8px;cursor:pointer">
            {{ 'exercise.favorite' | translate }}
          </label>
        </div>

        <div class="field" style="margin-bottom:12px">
          <label>{{ 'exercise.categories' | translate }}</label>
          <div class="category-list">
            @for (cat of flatCategories; track cat.id) {
              <div class="cat-row">
                <p-checkbox
                  [binary]="true"
                  [ngModel]="selectedCategoryIds.has(cat.id)"
                  [name]="'cat_' + cat.id"
                  [inputId]="'cat_' + cat.id"
                  (onChange)="toggleCategory(cat.id)"
                />
                <label [for]="'cat_' + cat.id" style="cursor:pointer">{{ cat.name }}</label>
              </div>
            }
          </div>
        </div>

        <div class="field" style="margin-bottom:12px">
          <label>{{ 'exercise.instructions' | translate }}</label>
          <p-editor [(ngModel)]="instructions" name="instructions" [style]="{ height: '110px' }">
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

        @if (type === 'repertoire') {
          <fieldset class="rep-fieldset" style="margin-bottom:12px">
            <legend>{{ 'exercise.repertoire_section' | translate }}</legend>

            <div class="field" style="margin-bottom:10px;margin-top:8px">
              <label>{{ 'exercise.piece_title' | translate }}</label>
              <input pInputText [(ngModel)]="title" name="title" style="width:100%" />
            </div>
            <div class="field" style="margin-bottom:10px">
              <label>{{ 'exercise.artist_composer' | translate }}</label>
              <input
                pInputText
                [(ngModel)]="artistComposer"
                name="artistComposer"
                style="width:100%"
              />
            </div>
            <div class="field" style="margin-bottom:10px">
              <label>{{ 'exercise.piece_section' | translate }}</label>
              <input pInputText [(ngModel)]="section" name="section" style="width:100%" />
            </div>
            <div class="field" style="margin-bottom:10px">
              <label>{{ 'exercise.repertoire_status' | translate }}</label>
              <p-select
                [(ngModel)]="repertoireStatusKey"
                name="repertoireStatusKey"
                [options]="repoStatusOptions()"
                optionValue="value"
              >
                <ng-template #selectedItem let-opt>{{ opt.labelKey | translate }}</ng-template>
                <ng-template #item let-opt>{{ opt.labelKey | translate }}</ng-template>
              </p-select>
            </div>
            <div class="grid2">
              <div class="field">
                <label>{{ 'exercise.current_bpm' | translate }}</label>
                <p-inputnumber
                  [(ngModel)]="currentBpm"
                  name="currentBpm"
                  [showButtons]="true"
                  buttonLayout="horizontal"
                  [step]="5"
                  [min]="20"
                  incrementButtonIcon="pi pi-plus"
                  decrementButtonIcon="pi pi-minus"
                />
              </div>
              <div class="field">
                <label>{{ 'exercise.target_bpm' | translate }}</label>
                <p-inputnumber
                  [(ngModel)]="targetBpm"
                  name="targetBpm"
                  [showButtons]="true"
                  buttonLayout="horizontal"
                  [step]="5"
                  [min]="20"
                  incrementButtonIcon="pi pi-plus"
                  decrementButtonIcon="pi pi-minus"
                />
              </div>
            </div>
          </fieldset>
        }

        @if (exerciseToEdit) {
          <app-exercise-attachment-panel [exerciseId]="exerciseToEdit.id" />
        } @else {
          <div class="staged-section">
            <div class="staged-header">
              <h4 class="staged-title">{{ 'attachment.title' | translate }}</h4>
              <p-button
                [label]="'attachment.upload' | translate"
                severity="secondary"
                size="small"
                (click)="stageInput.click()"
              />
              <input
                #stageInput
                type="file"
                style="display:none"
                accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml,application/pdf"
                (change)="onStageFile($event)"
              />
            </div>
            <div class="staged-list">
              @if (stagedFiles().length === 0) {
                <span class="staged-empty">{{ 'attachment.empty' | translate }}</span>
              }
              @for (f of stagedFiles(); track f.name + f.size) {
                <div class="staged-item">
                  @if (isImageFile(f)) {
                    <img [src]="blobUrl(f)" [alt]="f.name" class="staged-preview" />
                  } @else {
                    <div class="staged-icon">📄</div>
                  }
                  <div class="staged-info">
                    <div class="staged-name">{{ f.name }}</div>
                    <div class="staged-meta">{{ formatSize(f.size) }}</div>
                  </div>
                  <p-button
                    icon="pi pi-trash"
                    severity="danger"
                    [text]="true"
                    size="small"
                    (click)="removeStagedFile(f)"
                  />
                </div>
              }
            </div>
          </div>
        }

        <app-validation-summary [items]="pendingValidations" />
        <div class="form-actions">
          <p-button
            type="button"
            [label]="'exercise.cancel' | translate"
            severity="secondary"
            [outlined]="true"
            (onClick)="cancelled.emit()"
          />
          <span [pTooltip]="firstValidationMsg" tooltipPosition="top">
            <p-button type="submit" [label]="'exercise.save' | translate" [disabled]="!isValid()" />
          </span>
        </div>
      </form>
    </div>
  `,
})
export class ExerciseFormComponent implements OnInit, OnDestroy {
  @Input() flatCategories: CategoryTreeNode[] = []
  @Input() exerciseToEdit: Exercise | null = null
  @Output() saved = new EventEmitter<{ data: CreateExerciseInput; files: File[] }>()
  @Output() cancelled = new EventEmitter<void>()

  @ViewChild(NgForm) protected ngForm?: NgForm

  private readonly catalogSvc = inject(CatalogService)
  private readonly t = inject(TranslateService)

  get pendingValidations(): ValidationItem[] {
    const shouldShow = (this.ngForm?.dirty ?? false) || !!this.exerciseToEdit
    if (!shouldShow) return []
    const items: ValidationItem[] = []
    if (!this.name.trim())
      items.push({ key: 'validation.exercise.name_required', fieldId: 'field-ex-name' })
    if (this.difficulty < 1 || this.difficulty > 5)
      items.push({ key: 'validation.exercise.difficulty_required', fieldId: 'field-ex-difficulty' })
    if (this.selectedCategoryIds.size === 0)
      items.push({ key: 'validation.exercise.category_required' })
    return items
  }

  get firstValidationMsg(): string | undefined {
    const key = this.pendingValidations[0]?.key
    return key ? this.t.instant(key) : undefined
  }

  type = 'free'
  url = ''
  name = ''
  description = ''
  difficulty = 3
  bpm: number | null = null
  manualPriority = ''
  favorite = false
  instructions = ''
  selectedCategoryIds = new Set<string>()
  title = ''
  artistComposer = ''
  section = ''
  repertoireStatusKey = ''
  currentBpm: number | null = null
  targetBpm: number | null = null

  repoStatusOptions = signal<SelectOption[]>([])
  stagedFiles = signal<File[]>([])
  private readonly blobUrls = new Map<File, string>()

  readonly typeOptions: SelectOption[] = [
    { value: 'free', labelKey: 'exercise.type_free' },
    { value: 'repertoire', labelKey: 'exercise.type_repertoire' },
  ]

  readonly priorityOptions: SelectOption[] = [
    { value: '', labelKey: 'exercise.priority_none' },
    { value: 'low', labelKey: 'exercise.priority_low' },
    { value: 'normal', labelKey: 'exercise.priority_normal' },
    { value: 'high', labelKey: 'exercise.priority_high' },
  ]

  async ngOnInit(): Promise<void> {
    if (this.exerciseToEdit) {
      const ex = this.exerciseToEdit
      this.type = ex.type
      this.url = ex.url ?? ''
      this.name = ex.name
      this.description = ''
      this.difficulty = ex.difficulty
      this.bpm = ex.bpm
      this.manualPriority = ex.manualPriority ?? ''
      this.favorite = ex.favorite
      this.instructions = ex.instructions ?? ''
      this.selectedCategoryIds = new Set(ex.categories.map((c) => c.id))
      if (ex.type === 'repertoire') {
        this.title = ex.title ?? ''
        this.artistComposer = ex.artistComposer ?? ''
        this.section = ex.section ?? ''
        this.repertoireStatusKey = ex.repertoireStatusKey ?? ''
        this.currentBpm = ex.currentBpm
        this.targetBpm = ex.targetBpm
        await this.onTypeChange('repertoire')
      }
    } else {
      if (this.flatCategories.length > 0) {
        this.selectedCategoryIds.add(this.flatCategories[0].id)
      }
    }
  }

  async onTypeChange(newType: string): Promise<void> {
    if (newType === 'repertoire' && this.repoStatusOptions().length === 0) {
      const entries = (await this.catalogSvc.getValues('repertoire_status')) as CatalogEntry[]
      this.repoStatusOptions.set([
        { value: '', labelKey: 'exercise.status_none' },
        ...entries.map((e) => ({ value: e.key, labelKey: e.i18nKey })),
      ])
    }
  }

  toggleCategory(id: string): void {
    if (this.selectedCategoryIds.has(id)) {
      this.selectedCategoryIds.delete(id)
    } else {
      this.selectedCategoryIds.add(id)
    }
  }

  isValid(): boolean {
    return (
      this.name.trim().length > 0 &&
      this.difficulty >= 1 &&
      this.difficulty <= 5 &&
      this.selectedCategoryIds.size > 0
    )
  }

  submit(): void {
    if (!this.isValid()) return
    const input: CreateExerciseInput = {
      name: this.name.trim(),
      successCriteria: {
        version: 1 as const,
        type: 'free' as const,
        content: this.editorValue(this.description),
      },
      difficulty: this.difficulty,
      bpm: this.bpm,
      manualPriority: (this.manualPriority || null) as never,
      favorite: this.favorite,
      instructions: this.editorValue(this.instructions) ?? undefined,
      categoryIds: [...this.selectedCategoryIds],
      type: this.type,
      url: this.url.trim() || null,
    }
    if (this.type === 'repertoire') {
      input.title = this.title || null
      input.artistComposer = this.artistComposer || null
      input.section = this.section || null
      input.repertoireStatusKey = this.repertoireStatusKey || null
      input.currentBpm = this.currentBpm
      input.targetBpm = this.targetBpm
    }
    this.saved.emit({ data: input, files: this.stagedFiles() })
    if (!this.exerciseToEdit) this.reset()
  }

  private editorValue(html: string): string | null {
    if (!html || html === '<p><br></p>') return null
    return html
  }

  onStageFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0]
    if (!file) return
    this.stagedFiles.update((list) => [...list, file])
    ;(event.target as HTMLInputElement).value = ''
  }

  removeStagedFile(file: File): void {
    const url = this.blobUrls.get(file)
    if (url) {
      URL.revokeObjectURL(url)
      this.blobUrls.delete(file)
    }
    this.stagedFiles.update((list) => list.filter((f) => f !== file))
  }

  blobUrl(file: File): string {
    if (!this.blobUrls.has(file)) {
      this.blobUrls.set(file, URL.createObjectURL(file))
    }
    return this.blobUrls.get(file)!
  }

  isImageFile(file: File): boolean {
    return file.type.startsWith('image/')
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  ngOnDestroy(): void {
    this.blobUrls.forEach((url) => URL.revokeObjectURL(url))
  }

  private reset(): void {
    this.type = 'free'
    this.url = ''
    this.name = ''
    this.description = ''
    this.difficulty = 3
    this.bpm = null
    this.manualPriority = ''
    this.favorite = false
    this.instructions = ''
    this.selectedCategoryIds = new Set()
    this.title = ''
    this.artistComposer = ''
    this.section = ''
    this.repertoireStatusKey = ''
    this.currentBpm = null
    this.targetBpm = null
    this.blobUrls.forEach((url) => URL.revokeObjectURL(url))
    this.blobUrls.clear()
    this.stagedFiles.set([])
  }
}
