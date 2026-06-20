import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  inject,
  signal,
  computed,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Editor } from 'primeng/editor'
import { Select } from 'primeng/select'
import { Checkbox } from 'primeng/checkbox'
import { Button } from 'primeng/button'
import { CategoryService } from '../../application/category.service'
import type { CategoryTreeNode } from '../../domain/category'
import type { CreateTemplateInput } from '../../application/template.service'
import type { BlockInput, PracticeTemplate } from '../../domain/template'

interface BlockDraft {
  categoryId: string
  durationPercent: number
  minExercises: number
  maxExercises: number
  inheritSubcategories: boolean
  order: number
}

@Component({
  selector: 'app-template-form',
  standalone: true,
  imports: [FormsModule, TranslatePipe, InputText, InputNumber, Select, Checkbox, Button, Editor],
  styles: [
    `
      .form-title {
        font-size: 1.15rem;
        font-weight: 700;
        color: var(--text);
        margin: 0 0 20px 0;
      }

      .checkbox-field {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.9rem;
        color: var(--text);
        cursor: pointer;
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

      .block-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        padding: 10px 0;
        border-bottom: 1px solid var(--border);
      }

      .block-row:last-of-type {
        border-bottom: none;
      }

      .block-row select {
        flex: 1 1 160px;
        min-width: 120px;
      }

      .block-row .pct-input {
        width: 70px;
        font-family: var(--font-mono);
      }

      .block-row .minmax-input {
        width: 56px;
        font-family: var(--font-mono);
      }

      .minmax-label {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.82rem;
        color: var(--text-secondary);
      }

      .inherit-label {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 0.82rem;
        color: var(--text-secondary);
        cursor: pointer;
      }

      .pct-suffix {
        font-size: 0.88rem;
        color: var(--text-muted);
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
    `,
  ],
  template: `
    <div class="card">
      <h2 class="form-title">
        {{ (templateToEdit ? 'template.edit' : 'template.new') | translate }}
      </h2>

      <form (ngSubmit)="submit()">
        <div class="field">
          <label>{{ 'template.name' | translate }}</label>
          <input pInputText [(ngModel)]="name" name="name" required style="width:100%" />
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
          <label>{{ 'template.total_duration' | translate }}</label>
          <p-inputnumber
            [(ngModel)]="totalDurationMinutes"
            name="totalDurationMinutes"
            [min]="1"
            required
          />
        </div>

        <div class="field" style="flex-direction:row;align-items:center;gap:8px;padding:8px 0">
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
            <div class="block-row">
              <p-select
                [(ngModel)]="block.categoryId"
                [name]="'catId_' + block.order"
                [options]="categoryOptions"
                optionValue="value"
                optionLabel="label"
                style="flex:1 1 160px;min-width:120px"
              />

              <p-inputnumber
                [(ngModel)]="block.durationPercent"
                [name]="'pct_' + block.order"
                [min]="1"
                [max]="100"
                [inputStyle]="{ width: '70px' }"
                suffix="%"
              />

              <span style="font-size:0.82rem;color:var(--text-secondary)">{{
                'template.min' | translate
              }}</span>
              <p-inputnumber
                [(ngModel)]="block.minExercises"
                [name]="'min_' + block.order"
                [min]="1"
                [inputStyle]="{ width: '56px' }"
              />

              <span style="font-size:0.82rem;color:var(--text-secondary)">{{
                'template.max' | translate
              }}</span>
              <p-inputnumber
                [(ngModel)]="block.maxExercises"
                [name]="'max_' + block.order"
                [min]="1"
                [inputStyle]="{ width: '56px' }"
              />

              <p-checkbox
                [(ngModel)]="block.inheritSubcategories"
                [name]="'inherit_' + block.order"
                [binary]="true"
                [inputId]="'inherit_' + block.order"
              />
              <label
                [for]="'inherit_' + block.order"
                style="font-size:0.82rem;color:var(--text-secondary);cursor:pointer"
              >
                {{ 'template.inherit_subcategories' | translate }}
              </label>

              <p-button
                type="button"
                icon="pi pi-times"
                severity="secondary"
                [outlined]="true"
                size="small"
                (onClick)="removeBlock(block.order)"
              />
            </div>
          }

          <div class="add-block-row">
            <p-button
              type="button"
              [label]="'template.add_block' | translate"
              severity="secondary"
              [outlined]="true"
              size="small"
              (onClick)="addBlock()"
            />
          </div>
        </fieldset>

        <div class="form-actions">
          <p-button
            type="button"
            [label]="'template.cancel' | translate"
            severity="secondary"
            [outlined]="true"
            (onClick)="cancelled.emit()"
          />
          <p-button type="submit" [label]="'template.save' | translate" [disabled]="!isValid()" />
        </div>
      </form>
    </div>
  `,
})
export class TemplateFormComponent implements OnInit {
  @Input() templateToEdit: PracticeTemplate | null = null
  @Output() saved = new EventEmitter<CreateTemplateInput>()
  @Output() cancelled = new EventEmitter<void>()

  private readonly categorySvc = inject(CategoryService)

  flatCategories: CategoryTreeNode[] = []
  categoryOptions: { value: string; label: string }[] = []

  name = ''
  description = ''
  totalDurationMinutes = 60
  restBetweenExercises = true
  restDurationSeconds = 30
  longRestEveryNExercises: number | null = null

  blocks = signal<BlockDraft[]>([])
  totalPercent = computed(() => this.blocks().reduce((s, b) => s + (b.durationPercent || 0), 0))
  percentageOk = computed(() => Math.round(this.totalPercent() * 100) === 10000)

  async ngOnInit(): Promise<void> {
    const tree = await this.categorySvc.getAll()
    this.flatCategories = this.flattenTree(tree)
    this.categoryOptions = this.flatCategories.map((c) => ({ value: c.id, label: c.name }))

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
          categoryId: b.categoryId,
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
  }

  addBlock(): void {
    const order = this.blocks().length + 1
    this.blocks.update((bs) => [
      ...bs,
      {
        categoryId: this.flatCategories[0]?.id ?? '',
        durationPercent: 0,
        minExercises: 1,
        maxExercises: 5,
        inheritSubcategories: true,
        order,
      },
    ])
  }

  removeBlock(order: number): void {
    this.blocks.update((bs) =>
      bs.filter((b) => b.order !== order).map((b, i) => ({ ...b, order: i + 1 })),
    )
  }

  isValid(): boolean {
    return (
      this.name.trim().length > 0 &&
      this.totalDurationMinutes > 0 &&
      this.blocks().length > 0 &&
      this.percentageOk() &&
      this.blocks().every((b) => b.categoryId && b.minExercises <= b.maxExercises)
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
          categoryId: b.categoryId,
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
