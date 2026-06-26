import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { FormsModule } from '@angular/forms'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { Checkbox } from 'primeng/checkbox'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { MessageService } from 'primeng/api'
import { ExerciseService } from '../../application/exercise.service'
import { CategoryService } from '../../application/category.service'
import { ExerciseListComponent } from './exercise-list.component'
import { ExerciseDetailComponent } from './exercise-detail.component'
import { ExerciseTypeSelectDialogComponent } from './exercise-type-select-dialog.component'
import { CategoryFilterNodeComponent } from './category-filter-node.component'
import type { Exercise, ManualPriority } from '../../domain/exercise'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-exercises-page',
  standalone: true,
  imports: [
    TranslatePipe,
    FormsModule,
    Button,
    InputText,
    Message,
    Skeleton,
    Toast,
    Checkbox,
    ToggleSwitch,
    ExerciseListComponent,
    ExerciseDetailComponent,
    ExerciseTypeSelectDialogComponent,
    CategoryFilterNodeComponent,
  ],
  providers: [MessageService],
  styles: [
    `
      .exercises-layout {
        display: flex;
        min-height: calc(100vh - var(--topnav-height, 56px));
      }

      .filter-panel {
        width: 240px;
        flex-shrink: 0;
        padding: 24px 20px;
        position: sticky;
        top: var(--topnav-height, 56px);
        align-self: flex-start;
        max-height: calc(100vh - var(--topnav-height, 56px));
        overflow-y: auto;
      }

      .filter-section {
        margin-bottom: 20px;
      }

      .filter-section-title {
        display: block;
        font-size: var(--text-xs);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: var(--text-color-secondary);
        margin-bottom: 8px;
      }

      .filter-check-row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 4px 0;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        cursor: pointer;
        user-select: none;
      }

      .filter-divider {
        border-top: 1px solid var(--surface-border);
        margin: 16px 0;
      }

      .clear-btn {
        display: block;
        width: 100%;
        text-align: left;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        cursor: pointer;
        margin-bottom: 16px;
        background: none;
        border: none;
        padding: 0;
        font-family: inherit;
      }

      .clear-btn.active {
        color: var(--primary-color);
        font-weight: 600;
      }

      .category-filter-tree {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .difficulty-label {
        font-size: 13px;
        color: var(--text-color-secondary);
      }

      .star-on {
        color: var(--text-color-secondary);
      }

      .star-off {
        color: var(--surface-border);
      }

      .main-area {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 20px;
        padding: 24px;
      }

      .page-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }

      .header-text {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .page-title {
        font-size: var(--text-xl);
        font-weight: 700;
        color: var(--text-color);
      }

      .page-subtitle {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }

      .search-bar {
        display: flex;
      }

      .search-input {
        width: 100%;
      }

      .skeleton-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .empty-cta {
        display: flex;
        flex-direction: column;
        gap: 16px;
        align-items: flex-start;
      }

      @media (max-width: 767px) {
        .exercises-layout {
          flex-direction: column;
        }

        .filter-panel {
          width: 100%;
          position: static;
          border-right: none;
          border-bottom: 1px solid var(--surface-border);
          max-height: none;
        }

        .main-area {
          padding: 16px;
        }

        .page-header {
          flex-direction: column;
          gap: 12px;
        }
      }
    `,
  ],
  template: `
    <p-toast />

    <app-exercise-type-select-dialog
      [(visible)]="showTypeDialog"
      (typeSelected)="onTypeSelected($event)"
    />

    <div class="exercises-layout">
      <aside class="filter-panel">
        <div class="filter-section">
          <button class="clear-btn" [class.active]="hasActiveFilters()" (click)="clearFilters()">
            {{ 'exercise.filter.clear' | translate }}
          </button>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'exercise.filter.categories' | translate }}</span>
          <div class="category-filter-tree">
            @for (node of categoryTree(); track node.id) {
              <app-category-filter-node
                [node]="node"
                [expanded]="categoryExpanded()"
                [selectedId]="selectedCategoryId()"
                [depth]="0"
                (toggleExpand)="onCategoryToggleExpand($event)"
                (selectCategory)="selectedCategoryId.set($event)"
              />
            }
          </div>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'exercise.filter.difficulty' | translate }}</span>
          @for (d of difficultyValues; track d) {
            <label class="filter-check-row" [for]="'diff-' + d">
              <p-checkbox
                [binary]="true"
                [ngModel]="selectedDifficulties().has(d)"
                (ngModelChange)="onDifficultyToggle(d)"
                [inputId]="'diff-' + d"
              />
              <span class="difficulty-label">
                @for (i of difficultyValues; track i) {
                  <span [class.star-on]="i <= d" [class.star-off]="i > d">★</span>
                }
              </span>
            </label>
          }
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'exercise.filter.type' | translate }}</span>
          @for (t of exerciseTypes; track t.value) {
            <label class="filter-check-row" [for]="'type-' + t.value">
              <p-checkbox
                [binary]="true"
                [ngModel]="selectedTypes().has(t.value)"
                (ngModelChange)="onTypeToggle(t.value)"
                [inputId]="'type-' + t.value"
              />
              <span>{{ t.labelKey | translate }}</span>
            </label>
          }
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'exercise.filter.priority' | translate }}</span>
          @for (p of priorityOptions; track p.labelKey) {
            <label class="filter-check-row" [for]="'prio-' + p.labelKey">
              <p-checkbox
                [binary]="true"
                [ngModel]="selectedPriorities().has(p.value)"
                (ngModelChange)="onPriorityToggle(p.value)"
                [inputId]="'prio-' + p.labelKey"
              />
              <span>{{ p.labelKey | translate }}</span>
            </label>
          }
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'exercise.filter.intensity' | translate }}</span>
          @for (v of intensityValues; track v) {
            <label class="filter-check-row" [for]="'int-' + v">
              <p-checkbox
                [binary]="true"
                [ngModel]="selectedIntensities().has(v)"
                (ngModelChange)="onIntensityToggle(v)"
                [inputId]="'int-' + v"
              />
              <span class="difficulty-label">{{
                'exercise.physical_intensity.' + v | translate
              }}</span>
            </label>
          }
        </div>

        <div class="filter-divider"></div>

        <label class="filter-check-row" for="toggle-warmup">
          <p-toggleswitch
            [ngModel]="showWarmupOnly()"
            (ngModelChange)="showWarmupOnly.set($event)"
            inputId="toggle-warmup"
          />
          <span>{{ 'exercise.filter.warmup_only' | translate }}</span>
        </label>

        <div class="filter-divider"></div>

        <label class="filter-check-row" for="toggle-archived">
          <p-toggleswitch
            [ngModel]="showArchived()"
            (ngModelChange)="showArchived.set($event)"
            inputId="toggle-archived"
          />
          <span>{{ 'exercise.show_archived' | translate }}</span>
        </label>

        <label class="filter-check-row" for="toggle-favorites">
          <p-toggleswitch
            [ngModel]="showFavorites()"
            (ngModelChange)="showFavorites.set($event)"
            inputId="toggle-favorites"
          />
          <span>{{ 'exercise.only_favorites' | translate }}</span>
        </label>
      </aside>

      <div class="main-area">
        <div class="page-header">
          <div class="header-text">
            <h1 class="page-title">{{ 'exercise.title' | translate }}</h1>
            <p class="page-subtitle">{{ 'exercise.subtitle' | translate }}</p>
          </div>
          <p-button
            icon="pi pi-plus"
            [label]="'exercise.add' | translate"
            (onClick)="showTypeDialog = true"
          />
        </div>

        <div class="search-bar">
          <input
            pInputText
            class="search-input"
            [placeholder]="'exercise.search_placeholder' | translate"
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
          />
        </div>

        @if (selectedExercise()) {
          <app-exercise-detail
            [exercise]="selectedExercise()!"
            (closed)="selectedExercise.set(null)"
          />
        } @else if (loading()) {
          <div class="skeleton-list">
            <p-skeleton height="56px" styleClass="w-full" />
            <p-skeleton height="56px" styleClass="w-full" />
            <p-skeleton height="56px" styleClass="w-full" />
          </div>
        } @else if (filteredExercises().length === 0) {
          @if (hasActiveFilters() || searchQuery()) {
            <p-message severity="info" [text]="'exercise.empty_filtered' | translate" />
          } @else {
            <div class="empty-cta">
              <p-message severity="info" [text]="'exercise.empty' | translate" />
              <p-button [label]="'exercise.add' | translate" (onClick)="showTypeDialog = true" />
            </div>
          }
        } @else {
          <app-exercise-list
            [exercises]="filteredExercises()"
            (selected)="selectedExercise.set($event)"
            (editRequested)="onEdit($event)"
            (archived)="onArchive($event)"
            (duplicated)="onDuplicate($event)"
          />
        }
      </div>
    </div>
  `,
})
export class ExercisesPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly categoryService = inject(CategoryService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly allExercises = signal<Exercise[]>([])
  readonly loading = signal(true)
  readonly categoryTree = signal<CategoryTreeNode[]>([])
  readonly selectedCategoryId = signal<string | null>(null)
  readonly categoryExpanded = signal<Set<string>>(new Set())
  readonly selectedDifficulties = signal<Set<number>>(new Set())
  readonly selectedTypes = signal<Set<string>>(new Set())
  readonly selectedPriorities = signal<Set<ManualPriority | null>>(new Set())
  readonly showArchived = signal(false)
  readonly showFavorites = signal(false)
  readonly showWarmupOnly = signal(false)
  readonly selectedIntensities = signal<Set<number>>(new Set())
  readonly searchQuery = signal('')
  readonly selectedExercise = signal<Exercise | null>(null)

  showTypeDialog = false

  readonly difficultyValues = [1, 2, 3, 4, 5]
  readonly intensityValues = [0, 1, 2, 3, 4, 5]

  readonly exerciseTypes = [
    { value: 'free', labelKey: 'exercise.type_free' },
    { value: 'strumming', labelKey: 'exercise.type_strumming' },
    { value: 'scales', labelKey: 'exercise.type_scales' },
    { value: 'chord_progression', labelKey: 'exercise.type_chord_progression' },
    { value: 'chord_changes', labelKey: 'exercise.type_chord_changes' },
    { value: 'repertoire', labelKey: 'exercise.type_repertoire' },
  ]

  readonly priorityOptions: { value: ManualPriority | null; labelKey: string }[] = [
    { value: null, labelKey: 'exercise.priority_none' },
    { value: 'low', labelKey: 'exercise.priority_low' },
    { value: 'normal', labelKey: 'exercise.priority_normal' },
    { value: 'high', labelKey: 'exercise.priority_high' },
  ]

  readonly selectedCategoryIds = computed<Set<string>>(() => {
    const id = this.selectedCategoryId()
    if (!id) return new Set<string>()
    const result = new Set<string>()
    const collect = (nodes: CategoryTreeNode[], include: boolean): void => {
      for (const node of nodes) {
        const hit = include || node.id === id
        if (hit) result.add(node.id)
        collect(node.children, hit)
      }
    }
    collect(this.categoryTree(), false)
    return result
  })

  readonly filteredExercises = computed<Exercise[]>(() => {
    const q = this.searchQuery().trim().toLowerCase()
    const catIds = this.selectedCategoryIds()
    const diffs = this.selectedDifficulties()
    const types = this.selectedTypes()
    const pris = this.selectedPriorities()
    const intensities = this.selectedIntensities()
    const archived = this.showArchived()
    const favs = this.showFavorites()
    const warmupOnly = this.showWarmupOnly()

    return this.allExercises().filter((ex) => {
      if (!archived && ex.archived) return false
      if (favs && !ex.favorite) return false
      if (warmupOnly && !ex.isWarmup) return false
      if (catIds.size > 0 && !ex.categories.some((c) => catIds.has(c.id))) return false
      if (diffs.size > 0 && !diffs.has(ex.difficulty)) return false
      if (types.size > 0 && !types.has(ex.type)) return false
      if (pris.size > 0 && !pris.has(ex.manualPriority ?? null)) return false
      if (intensities.size > 0 && !intensities.has(ex.physicalIntensity)) return false
      if (q && !ex.name.toLowerCase().includes(q)) return false
      return true
    })
  })

  readonly hasActiveFilters = computed(
    () =>
      this.selectedCategoryId() !== null ||
      this.selectedDifficulties().size > 0 ||
      this.selectedTypes().size > 0 ||
      this.selectedPriorities().size > 0 ||
      this.selectedIntensities().size > 0 ||
      this.showArchived() ||
      this.showFavorites() ||
      this.showWarmupOnly(),
  )

  async ngOnInit(): Promise<void> {
    await Promise.all([this.load(), this.loadCategories()])
  }

  onTypeSelected(type: string): void {
    void this.router.navigate(['/exercises', 'new', type])
  }

  onEdit(ex: Exercise): void {
    void this.router.navigate(['/exercises', ex.id, 'edit'])
  }

  async onArchive(id: string): Promise<void> {
    await this.exerciseService.archive(id)
    await this.load()
  }

  async onDuplicate(id: string): Promise<void> {
    await this.exerciseService.duplicate(id)
    await this.load()
  }

  onCategoryToggleExpand(id: string): void {
    const next = new Set(this.categoryExpanded())
    if (next.has(id)) {
      next.delete(id)
    } else {
      next.add(id)
    }
    this.categoryExpanded.set(next)
  }

  onDifficultyToggle(d: number): void {
    const next = new Set(this.selectedDifficulties())
    if (next.has(d)) {
      next.delete(d)
    } else {
      next.add(d)
    }
    this.selectedDifficulties.set(next)
  }

  onTypeToggle(t: string): void {
    const next = new Set(this.selectedTypes())
    if (next.has(t)) {
      next.delete(t)
    } else {
      next.add(t)
    }
    this.selectedTypes.set(next)
  }

  onPriorityToggle(p: ManualPriority | null): void {
    const next = new Set(this.selectedPriorities())
    if (next.has(p)) {
      next.delete(p)
    } else {
      next.add(p)
    }
    this.selectedPriorities.set(next)
  }

  clearFilters(): void {
    this.selectedCategoryId.set(null)
    this.selectedDifficulties.set(new Set())
    this.selectedTypes.set(new Set())
    this.selectedPriorities.set(new Set())
    this.selectedIntensities.set(new Set())
    this.showArchived.set(false)
    this.showFavorites.set(false)
    this.showWarmupOnly.set(false)
    this.searchQuery.set('')
  }

  onIntensityToggle(v: number): void {
    const next = new Set(this.selectedIntensities())
    if (next.has(v)) {
      next.delete(v)
    } else {
      next.add(v)
    }
    this.selectedIntensities.set(next)
  }

  private async load(): Promise<void> {
    this.loading.set(true)
    try {
      this.allExercises.set(await this.exerciseService.getAll({}))
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('exercise.list_load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  private async loadCategories(): Promise<void> {
    try {
      this.categoryTree.set(await this.categoryService.getAll())
    } catch {
      // non-critical — filter panel will be empty
    }
  }
}
