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
  template: `
    <form (ngSubmit)="submit()">
      <div>
        <label>{{ 'template.name' | translate }}</label>
        <input [(ngModel)]="name" name="name" required />
      </div>
      <div>
        <label>{{ 'template.description' | translate }}</label>
        <textarea [(ngModel)]="description" name="description"></textarea>
      </div>
      <div>
        <label>{{ 'template.total_duration' | translate }}</label>
        <input
          type="number"
          [(ngModel)]="totalDurationMinutes"
          name="totalDurationMinutes"
          min="1"
          required
        />
      </div>
      <div>
        <label>
          <input type="checkbox" [(ngModel)]="restBetweenExercises" name="restBetweenExercises" />
          {{ 'template.rest_between' | translate }}
        </label>
      </div>
      @if (restBetweenExercises) {
        <div>
          <label>{{ 'template.rest_duration' | translate }}</label>
          <input
            type="number"
            [(ngModel)]="restDurationSeconds"
            name="restDurationSeconds"
            min="0"
          />
        </div>
        <div>
          <label>{{ 'template.long_rest_every' | translate }}</label>
          <input
            type="number"
            [(ngModel)]="longRestEveryNExercises"
            name="longRestEveryNExercises"
            min="1"
          />
        </div>
      }

      <fieldset>
        <legend>{{ 'template.blocks' | translate }}</legend>

        <div [class.percent-error]="!percentageOk()">
          {{ 'template.total_percent' | translate }}: {{ totalPercent() }}%
          @if (!percentageOk()) {
            <span class="error"> — {{ 'template.percent_must_be_100' | translate }}</span>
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
              type="number"
              [(ngModel)]="block.durationPercent"
              [name]="'pct_' + block.order"
              min="1"
              max="100"
              style="width:70px"
            />%
            <label>
              {{ 'template.min' | translate }}
              <input
                type="number"
                [(ngModel)]="block.minExercises"
                [name]="'min_' + block.order"
                min="1"
                style="width:50px"
              />
            </label>
            <label>
              {{ 'template.max' | translate }}
              <input
                type="number"
                [(ngModel)]="block.maxExercises"
                [name]="'max_' + block.order"
                min="1"
                style="width:50px"
              />
            </label>
            <label>
              <input
                type="checkbox"
                [(ngModel)]="block.inheritSubcategories"
                [name]="'inherit_' + block.order"
              />
              {{ 'template.inherit_subcategories' | translate }}
            </label>
            <button type="button" (click)="removeBlock(block.order)">✕</button>
          </div>
        }

        <button type="button" (click)="addBlock()">{{ 'template.add_block' | translate }}</button>
      </fieldset>

      <button type="submit" [disabled]="!isValid()">{{ 'template.save' | translate }}</button>
      <button type="button" (click)="cancelled.emit()">{{ 'template.cancel' | translate }}</button>
    </form>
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
