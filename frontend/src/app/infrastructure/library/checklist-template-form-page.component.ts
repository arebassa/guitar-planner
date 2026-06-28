import { Component, OnInit, computed, inject, signal } from '@angular/core'
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms'
import { Router, ActivatedRoute } from '@angular/router'
import { toSignal } from '@angular/core/rxjs-interop'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { AutoComplete, type AutoCompleteCompleteEvent } from 'primeng/autocomplete'
import { Button } from 'primeng/button'
import { Card } from 'primeng/card'
import { Editor } from 'primeng/editor'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { MessageService } from 'primeng/api'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { Tooltip } from 'primeng/tooltip'
import { take } from 'rxjs/operators'
import { ChecklistTemplateService } from '../../application/checklist-template.service'
import { CriteriaListFieldComponent } from '../shared/criteria-list-field.component'
import {
  ValidationSummaryComponent,
  type ValidationItem,
} from '../shared/validation-summary.component'

function editorValue(html: string | null): string | null {
  if (!html || html === '<p><br></p>') return null
  return html
}

const itemsNotEmpty: ValidatorFn = (control) => {
  const items: string[] = control.value ?? []
  return items.every((s) => s.trim().length === 0) ? { itemsEmpty: true } : null
}

@Component({
  selector: 'app-checklist-template-form-page',
  standalone: true,
  providers: [MessageService],
  imports: [
    FormsModule,
    ReactiveFormsModule,
    TranslatePipe,
    AutoComplete,
    Button,
    Card,
    Editor,
    InputText,
    Message,
    Skeleton,
    Toast,
    Tooltip,
    CriteriaListFieldComponent,
    ValidationSummaryComponent,
  ],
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
        max-width: 720px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
      }

      .fields-col {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .field label {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
      }

      .optional-label {
        font-weight: 400;
        color: var(--text-color-secondary);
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
          @if (isEditMode()) {
            {{ 'library.checklist_template.edit_title' | translate }}
          } @else {
            {{ 'library.checklist_template.new_title' | translate }}
          }
        </h1>

        <span [pTooltip]="pendingValidations()[0]?.key ?? '' | translate" tooltipPosition="top">
          <p-button
            [label]="'action.save' | translate"
            [disabled]="form.invalid"
            (onClick)="onSave()"
          />
        </span>
      </div>

      @if (isTouched() && form.invalid) {
        <app-validation-summary [items]="pendingValidations()" />
      }
    </div>

    @if (loading()) {
      <div class="page-content">
        <p-skeleton height="56px" styleClass="w-full" />
        <p-skeleton height="120px" styleClass="w-full" />
        <p-skeleton height="56px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
      </div>
    } @else if (loadError()) {
      <div class="page-content">
        <p-message severity="error" [text]="'library.checklist_template.load_error' | translate" />
      </div>
    } @else {
      <div class="page-content">
        <!-- Section 1: Info -->
        <p-card>
          <ng-template #header>
            <span>{{ 'library.checklist_template.section.info' | translate }}</span>
          </ng-template>

          <div class="fields-col">
            <!-- Name -->
            <div class="field">
              <label for="field-name">
                {{ 'library.checklist_template.field.name' | translate }}
              </label>
              <input
                pInputText
                id="field-name"
                [formControl]="form.controls.name"
                (blur)="isTouched.set(true)"
              />
            </div>

            <!-- Description -->
            <div class="field">
              <label for="field-description">
                {{ 'library.checklist_template.field.description' | translate
                }}<span class="optional-label"> ({{ 'form.optional' | translate }})</span>
              </label>
              <p-editor
                id="field-description"
                [formControl]="form.controls.description"
                [style]="{ height: '120px' }"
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

            <!-- Tags -->
            <div class="field">
              <label for="field-tags">
                {{ 'library.checklist_template.field.tags' | translate
                }}<span class="optional-label"> ({{ 'form.optional' | translate }})</span>
              </label>
              <p-autocomplete
                id="field-tags"
                [ngModel]="tagsBuffer()"
                (ngModelChange)="onTagsChange($event)"
                [ngModelOptions]="{ standalone: true }"
                [multiple]="true"
                [forceSelection]="false"
                [suggestions]="tagSuggestions()"
                (completeMethod)="filterTags($event)"
                [placeholder]="'library.checklist_template.field.tags_placeholder' | translate"
                styleClass="w-full"
              />
            </div>
          </div>
        </p-card>

        <!-- Section 2: Items -->
        <p-card>
          <ng-template #header>
            <span>{{ 'library.checklist_template.section.items' | translate }}</span>
          </ng-template>

          <app-criteria-list-field [formControl]="form.controls.items" />
        </p-card>
      </div>
    }
  `,
})
export class ChecklistTemplateFormPageComponent implements OnInit {
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly service = inject(ChecklistTemplateService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly isEditMode = signal(false)
  readonly templateId = signal<string | null>(null)
  readonly allTags = signal<string[]>([])
  readonly tagSuggestions = signal<string[]>([])
  readonly isTouched = signal(false)
  readonly tagsBuffer = signal<string[]>([])

  readonly form = new FormGroup({
    name: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(1)],
    }),
    description: new FormControl<string | null>(null),
    tags: new FormControl<string[]>([], { nonNullable: true }),
    items: new FormControl<string[]>([], { nonNullable: true, validators: [itemsNotEmpty] }),
  })

  private readonly _formStatus = toSignal(this.form.statusChanges, {
    initialValue: this.form.status,
  })

  readonly pendingValidations = computed<ValidationItem[]>(() => {
    this._formStatus()
    const items: ValidationItem[] = []
    if (!this.form.controls.name.value?.trim()) {
      items.push({ key: 'validation.checklist_template.name_required', fieldId: 'field-name' })
    }
    if (this.form.controls.items.errors?.['itemsEmpty']) {
      items.push({ key: 'validation.checklist_template.items_required', fieldId: undefined })
    }
    return items
  })

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')
    if (id) {
      this.templateId.set(id)
      this.isEditMode.set(true)
    }

    const [tags] = await Promise.allSettled([
      this.service.getTags(),
      this.isEditMode() ? this.loadTemplate(id!) : Promise.resolve(),
    ])
    if (tags.status === 'fulfilled') {
      this.allTags.set([...tags.value].sort())
    }

    this.tagsBuffer.set(this.form.controls.tags.value)
    this.form.valueChanges.pipe(take(1)).subscribe(() => this.isTouched.set(true))
  }

  private async loadTemplate(id: string): Promise<void> {
    this.loading.set(true)
    try {
      const tpl = await this.service.getOne(id)
      this.form.setValue({
        name: tpl.name,
        description: tpl.description ?? null,
        tags: [...tpl.tags],
        items: [...tpl.items],
      })
      this.tagsBuffer.set([...tpl.tags])
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  filterTags(event: AutoCompleteCompleteEvent): void {
    const q = event.query.trim()
    const ql = q.toLowerCase()
    const existing = q
      ? this.allTags().filter((t) => t.toLowerCase().includes(ql))
      : [...this.allTags()]
    const suggestions =
      q && !existing.some((t) => t.toLowerCase() === ql) ? [q, ...existing] : existing
    this.tagSuggestions.set(suggestions)
  }

  onTagsChange(tags: string[]): void {
    this.tagsBuffer.set(tags)
    this.form.controls.tags.setValue(tags)
  }

  navigateBack(): void {
    void this.router.navigate(['/library/checklist-templates'])
  }

  async onSave(): Promise<void> {
    if (this.form.invalid) return
    const payload = {
      name: this.form.controls.name.value.trim(),
      description: editorValue(this.form.controls.description.value),
      tags: this.form.controls.tags.value,
      items: this.form.controls.items.value.map((s) => s.trim()).filter((s) => s.length > 0),
    }
    try {
      if (this.isEditMode()) {
        await this.service.update(this.templateId()!, payload)
      } else {
        await this.service.create(payload)
      }
      void this.router.navigate(['/library/checklist-templates'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.checklist_template.save_error'),
      })
    }
  }
}
