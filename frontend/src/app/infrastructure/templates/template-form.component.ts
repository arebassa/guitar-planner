import { Component, EventEmitter, OnInit, Output, inject, signal, computed } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { CategoryService } from '../../application/category.service'
import type { CategoryTreeNode } from '../../domain/category'
import type { CreateTemplateInput } from '../../application/template.service'
import type { BlockInput } from '../../domain/template'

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
  imports: [FormsModule, TranslatePipe],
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
      <h2 class="form-title">{{ 'template.new' | translate }}</h2>

      <form (ngSubmit)="submit()">
        <div class="field">
          <label>{{ 'template.name' | translate }}</label>
          <input [(ngModel)]="name" name="name" required />
        </div>

        <div class="field">
          <label>{{ 'template.description' | translate }}</label>
          <textarea [(ngModel)]="description" name="description"></textarea>
        </div>

        <div class="field">
          <label>{{ 'template.total_duration' | translate }}</label>
          <input
            type="number"
            [(ngModel)]="totalDurationMinutes"
            name="totalDurationMinutes"
            min="1"
            required
            style="font-family: var(--font-mono)"
          />
        </div>

        <div class="field">
          <label class="checkbox-field">
            <input type="checkbox" [(ngModel)]="restBetweenExercises" name="restBetweenExercises" />
            {{ 'template.rest_between' | translate }}
          </label>
        </div>

        @if (restBetweenExercises) {
          <div class="field">
            <label>{{ 'template.rest_duration' | translate }}</label>
            <input
              type="number"
              [(ngModel)]="restDurationSeconds"
              name="restDurationSeconds"
              min="0"
              style="font-family: var(--font-mono)"
            />
          </div>

          <div class="field">
            <label>{{ 'template.long_rest_every' | translate }}</label>
            <input
              type="number"
              [(ngModel)]="longRestEveryNExercises"
              name="longRestEveryNExercises"
              min="1"
              style="font-family: var(--font-mono)"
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
              <select [(ngModel)]="block.categoryId" [name]="'catId_' + block.order">
                <option value="">{{ 'template.select_category' | translate }}</option>
                @for (cat of flatCategories; track cat.id) {
                  <option [value]="cat.id">{{ cat.name }}</option>
                }
              </select>

              <input
                class="pct-input"
                type="number"
                [(ngModel)]="block.durationPercent"
                [name]="'pct_' + block.order"
                min="1"
                max="100"
              />
              <span class="pct-suffix">%</span>

              <label class="minmax-label">
                {{ 'template.min' | translate }}
                <input
                  class="minmax-input"
                  type="number"
                  [(ngModel)]="block.minExercises"
                  [name]="'min_' + block.order"
                  min="1"
                />
              </label>

              <label class="minmax-label">
                {{ 'template.max' | translate }}
                <input
                  class="minmax-input"
                  type="number"
                  [(ngModel)]="block.maxExercises"
                  [name]="'max_' + block.order"
                  min="1"
                />
              </label>

              <label class="inherit-label">
                <input
                  type="checkbox"
                  [(ngModel)]="block.inheritSubcategories"
                  [name]="'inherit_' + block.order"
                />
                {{ 'template.inherit_subcategories' | translate }}
              </label>

              <button type="button" class="btn btn-ghost btn-sm" (click)="removeBlock(block.order)">
                ✕
              </button>
            </div>
          }

          <div class="add-block-row">
            <button type="button" class="btn btn-secondary btn-sm" (click)="addBlock()">
              {{ 'template.add_block' | translate }}
            </button>
          </div>
        </fieldset>

        <div class="form-actions">
          <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">
            {{ 'template.cancel' | translate }}
          </button>
          <button type="submit" class="btn btn-primary" [disabled]="!isValid()">
            {{ 'template.save' | translate }}
          </button>
        </div>
      </form>
    </div>
  `,
})
export class TemplateFormComponent implements OnInit {
  @Output() saved = new EventEmitter<CreateTemplateInput>()
  @Output() cancelled = new EventEmitter<void>()

  private readonly categorySvc = inject(CategoryService)

  flatCategories: CategoryTreeNode[] = []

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
    this.addBlock()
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
      description: this.description || null,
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
    this.reset()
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
