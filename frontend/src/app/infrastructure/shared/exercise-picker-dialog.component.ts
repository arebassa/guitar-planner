import { Component, computed, effect, inject, input, output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Dialog } from 'primeng/dialog'
import { Checkbox } from 'primeng/checkbox'
import { Tag } from 'primeng/tag'
import { InputText } from 'primeng/inputtext'
import { ProgressSpinner } from 'primeng/progressspinner'
import { Toast } from 'primeng/toast'
import { Button } from 'primeng/button'
import { MessageService } from 'primeng/api'
import { ExerciseService } from '../../application/exercise.service'
import { CategoryService } from '../../application/category.service'
import { EXERCISE_TYPES } from '../../domain/exercise-type'
import type { CategoryTreeNode } from '../../domain/category'

export interface ExercisePickerResult {
  id: string
  name: string
  type: string
  categories: string[]
  difficulty: number
}

interface PickerExercise {
  id: string
  name: string
  type: string
  difficulty: number
  categoryIds: string[]
  categoryNames: string[]
}

interface FlatCategory {
  id: string
  name: string
  depth: number
}

@Component({
  selector: 'app-exercise-picker-dialog',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Dialog,
    Checkbox,
    Tag,
    InputText,
    ProgressSpinner,
    Toast,
    Button,
  ],
  providers: [MessageService],
  styles: [
    `
      .picker-layout {
        display: flex;
        height: 100%;
        overflow: hidden;
      }
      .picker-filters {
        width: 200px;
        flex-shrink: 0;
        background: var(--surface-card);
        border-right: 1px solid var(--surface-border);
        padding: 16px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 20px;
      }
      .filter-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .filter-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--text-color-secondary);
        margin: 0;
      }
      .filter-check-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        color: var(--text-color);
      }
      .filter-check-row label {
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .filter-tree {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .difficulty-chips {
        display: flex;
        gap: 4px;
      }
      .diff-chip {
        width: 28px;
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 4px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        border: 1px solid var(--surface-border);
        color: var(--text-color-secondary);
        transition:
          border-color 0.15s,
          color 0.15s;
      }
      .diff-chip.active {
        border-color: var(--primary-color);
        color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 10%, transparent);
      }
      .clear-filters {
        background: none;
        border: none;
        padding: 0;
        font-size: 12px;
        color: var(--text-color-secondary);
        cursor: pointer;
        text-decoration: underline;
        text-align: left;
      }
      .picker-main {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .picker-search {
        padding: 12px 16px;
        border-bottom: 1px solid var(--surface-border);
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .search-wrap {
        position: relative;
        flex: 1;
      }
      .search-wrap .search-icon {
        position: absolute;
        left: 10px;
        top: 50%;
        transform: translateY(-50%);
        color: var(--text-color-secondary);
        font-size: 13px;
      }
      .search-input {
        width: 100%;
        padding-left: 32px;
      }
      .filters-toggle {
        display: none;
      }
      .picker-results {
        flex: 1;
        overflow-y: auto;
      }
      .picker-loading,
      .picker-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 100%;
        gap: 12px;
        color: var(--text-color-secondary);
        font-size: 14px;
        text-align: center;
        padding: 16px;
      }
      .picker-empty i {
        font-size: 48px;
        color: var(--text-color-secondary);
      }
      .exercise-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 16px;
        cursor: pointer;
        border-bottom: 1px solid var(--surface-border);
        transition: background 0.12s;
      }
      .exercise-row:last-child {
        border-bottom: none;
      }
      .exercise-row:hover {
        background: var(--surface-hover);
      }
      .exercise-row__main {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .exercise-row__name {
        font-size: 14px;
        font-weight: 500;
        color: var(--text-color);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .exercise-row__cats {
        font-size: 12px;
        color: var(--text-color-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .exercise-row__meta {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
        margin-left: 12px;
      }
      .exercise-row__diff {
        font-size: 12px;
        color: var(--text-color-secondary);
        white-space: nowrap;
      }
      @media (max-width: 767px) {
        .picker-filters {
          display: none;
        }
        .picker-filters.visible {
          display: flex;
          width: 100%;
          border-right: none;
          border-bottom: 1px solid var(--surface-border);
        }
        .filters-toggle {
          display: inline-flex;
        }
        .exercise-row__diff {
          display: none;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-dialog
      [header]="'exercise_picker.title' | translate"
      [visible]="visible()"
      (onHide)="onHide()"
      [modal]="true"
      [draggable]="false"
      [style]="{ width: '760px', 'max-width': '96vw', height: '560px', 'max-height': '90vh' }"
      [contentStyle]="{ padding: '0', overflow: 'hidden', height: '100%' }"
    >
      <div class="picker-layout">
        <aside class="picker-filters" [class.visible]="filtersVisible()">
          <section class="filter-section">
            <h4 class="filter-label">{{ 'exercise_picker.filter.category' | translate }}</h4>
            <div class="filter-tree">
              @for (cat of flatCategories(); track cat.id) {
                <div class="filter-check-row" [style.padding-left.px]="cat.depth * 14">
                  <p-checkbox
                    [inputId]="'cat-' + cat.id"
                    [binary]="true"
                    [ngModel]="selectedCategories().includes(cat.id)"
                    (ngModelChange)="onToggleCategory(cat.id)"
                  />
                  <label [for]="'cat-' + cat.id">{{ cat.name }}</label>
                </div>
              }
            </div>
          </section>

          <section class="filter-section">
            <h4 class="filter-label">{{ 'exercise_picker.filter.type' | translate }}</h4>
            @for (type of exerciseTypes; track type) {
              <div class="filter-check-row">
                <p-checkbox
                  [inputId]="'type-' + type"
                  [binary]="true"
                  [ngModel]="selectedTypes().includes(type)"
                  (ngModelChange)="onToggleType(type)"
                />
                <label [for]="'type-' + type">{{ 'exercise.type_' + type | translate }}</label>
              </div>
            }
          </section>

          <section class="filter-section">
            <h4 class="filter-label">{{ 'exercise_picker.filter.difficulty' | translate }}</h4>
            <div class="difficulty-chips">
              @for (d of difficulties; track d) {
                <span
                  class="diff-chip"
                  [class.active]="selectedDifficulties().includes(d)"
                  (click)="onToggleDifficulty(d)"
                  >{{ d }}</span
                >
              }
            </div>
          </section>

          @if (hasActiveFilters()) {
            <button class="clear-filters" (click)="clearFilters()">
              {{ 'exercise_picker.clear_filters' | translate }}
            </button>
          }
        </aside>

        <div class="picker-main">
          <div class="picker-search">
            <p-button
              class="filters-toggle"
              [text]="true"
              size="small"
              icon="pi pi-filter"
              [label]="'exercise_picker.filter.type' | translate"
              (onClick)="filtersVisible.set(!filtersVisible())"
            />
            <div class="search-wrap">
              <i class="pi pi-search search-icon"></i>
              <input
                pInputText
                id="picker-search"
                class="search-input"
                [placeholder]="'exercise_picker.search_placeholder' | translate"
                [ngModel]="searchInput()"
                (ngModelChange)="onSearchInput($event)"
              />
            </div>
          </div>

          <div class="picker-results">
            @if (loading()) {
              <div class="picker-loading">
                <p-progressspinner [strokeWidth]="'3'" styleClass="picker-spinner" />
              </div>
            } @else if (filtered().length === 0) {
              <div class="picker-empty">
                @if (hasActiveFilters() || searchQuery()) {
                  <i class="pi pi-search"></i>
                  <p>{{ 'exercise_picker.empty' | translate }}</p>
                } @else {
                  <i class="pi pi-book"></i>
                  <p>{{ 'exercise_picker.no_exercises' | translate }}</p>
                }
              </div>
            } @else {
              @for (ex of filtered(); track ex.id) {
                <div class="exercise-row" (click)="onSelect(ex)">
                  <div class="exercise-row__main">
                    <span class="exercise-row__name">{{ ex.name }}</span>
                    <span class="exercise-row__cats">{{ ex.categoryNames.join(', ') }}</span>
                  </div>
                  <div class="exercise-row__meta">
                    <p-tag
                      [value]="'exercise.type_' + ex.type | translate"
                      severity="secondary"
                      styleClass="type-tag"
                    />
                    <span class="exercise-row__diff">★ {{ ex.difficulty }}</span>
                  </div>
                </div>
              }
            }
          </div>
        </div>
      </div>
    </p-dialog>
  `,
})
export class ExercisePickerDialogComponent {
  readonly visible = input.required<boolean>()
  readonly visibleChange = output<boolean>()
  readonly exerciseSelected = output<ExercisePickerResult>()

  private readonly exerciseSvc = inject(ExerciseService)
  private readonly categorySvc = inject(CategoryService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly exerciseTypes = EXERCISE_TYPES as readonly string[]
  readonly difficulties = [1, 2, 3, 4, 5]

  private readonly exercises = signal<PickerExercise[]>([])
  private readonly categoryTree = signal<CategoryTreeNode[]>([])
  readonly loading = signal(false)
  private loaded = false

  readonly searchInput = signal('')
  readonly searchQuery = signal('')
  private searchTimer: ReturnType<typeof setTimeout> | null = null

  readonly selectedCategories = signal<string[]>([])
  readonly selectedTypes = signal<string[]>([])
  readonly selectedDifficulties = signal<number[]>([])
  readonly filtersVisible = signal(false)

  readonly flatCategories = computed<FlatCategory[]>(() => this.flatten(this.categoryTree(), 0))

  readonly hasActiveFilters = computed(
    () =>
      this.selectedCategories().length > 0 ||
      this.selectedTypes().length > 0 ||
      this.selectedDifficulties().length > 0 ||
      this.searchQuery().trim().length > 0,
  )

  readonly filtered = computed<PickerExercise[]>(() => {
    const q = this.searchQuery().trim().toLowerCase()
    const cats = this.selectedCategories()
    const types = this.selectedTypes()
    const diffs = this.selectedDifficulties()
    return this.exercises().filter((ex) => {
      if (q && !ex.name.toLowerCase().includes(q)) return false
      if (cats.length > 0 && !ex.categoryIds.some((id) => cats.includes(id))) return false
      if (types.length > 0 && !types.includes(ex.type)) return false
      if (diffs.length > 0 && !diffs.includes(ex.difficulty)) return false
      return true
    })
  })

  constructor() {
    // Lazy-load exercises + categories the first time the dialog opens; cached for
    // the component's lifetime (does not reload on subsequent opens).
    effect(() => {
      if (this.visible() && !this.loaded) {
        this.loaded = true
        void this.load()
      }
    })
  }

  onHide(): void {
    this.visibleChange.emit(false)
  }

  onSelect(ex: PickerExercise): void {
    this.exerciseSelected.emit({
      id: ex.id,
      name: ex.name,
      type: ex.type,
      categories: ex.categoryNames,
      difficulty: ex.difficulty,
    })
    this.visibleChange.emit(false)
  }

  onSearchInput(value: string): void {
    this.searchInput.set(value)
    if (this.searchTimer) clearTimeout(this.searchTimer)
    this.searchTimer = setTimeout(() => this.searchQuery.set(value), 200)
  }

  onToggleCategory(id: string): void {
    this.selectedCategories.update((arr) =>
      arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id],
    )
  }

  onToggleType(type: string): void {
    this.selectedTypes.update((arr) =>
      arr.includes(type) ? arr.filter((x) => x !== type) : [...arr, type],
    )
  }

  onToggleDifficulty(d: number): void {
    this.selectedDifficulties.update((arr) =>
      arr.includes(d) ? arr.filter((x) => x !== d) : [...arr, d],
    )
  }

  clearFilters(): void {
    this.selectedCategories.set([])
    this.selectedTypes.set([])
    this.selectedDifficulties.set([])
    this.searchInput.set('')
    this.searchQuery.set('')
  }

  private async load(): Promise<void> {
    this.loading.set(true)
    try {
      const [exercises, categories] = await Promise.all([
        this.exerciseSvc.getAll(),
        this.categorySvc.getAll(),
      ])
      this.exercises.set(
        exercises
          .filter((e) => !e.archived)
          .map((e) => ({
            id: e.id,
            name: e.name,
            type: e.type,
            difficulty: e.difficulty,
            categoryIds: e.categories.map((c) => c.id),
            categoryNames: e.categories.map((c) => c.name),
          })),
      )
      this.categoryTree.set(categories)
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('exercise_picker.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  private flatten(nodes: CategoryTreeNode[], depth: number): FlatCategory[] {
    const out: FlatCategory[] = []
    for (const node of nodes) {
      out.push({ id: node.id, name: node.name, depth })
      if (node.children?.length) out.push(...this.flatten(node.children, depth + 1))
    }
    return out
  }
}
