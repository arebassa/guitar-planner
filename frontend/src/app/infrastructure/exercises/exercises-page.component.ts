import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { FormsModule } from '@angular/forms'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { Tooltip } from 'primeng/tooltip'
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

const CATEGORIES_SECTION_COLLAPSED_KEY = 'exercises.categoriesSectionCollapsed'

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
    Tooltip,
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
        height: calc(100vh - var(--topnav-height, 56px));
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

      .filter-section-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        cursor: pointer;
      }

      .filter-section-header .filter-section-title {
        margin-bottom: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .section-chevron {
        font-size: 11px;
        color: var(--text-color-secondary);
        flex-shrink: 0;
      }

      .filter-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }

      .filter-chip {
        height: 28px;
        padding: 0 8px;
        min-width: 32px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.8rem;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }

      .filter-chip:hover:not(.filter-chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }

      .filter-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }

      .filter-chip--icon {
        padding: 0 6px;
      }

      .filter-chip--icon i {
        font-size: 0.85rem;
      }

      .filter-divider {
        border-top: 1px solid var(--surface-border);
        margin: 16px 0;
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

      .clear-link {
        display: block;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        cursor: pointer;
        margin-bottom: 16px;
        background: none;
        border: none;
        padding: 0;
        font-family: inherit;
      }

      .clear-link.active {
        color: var(--primary-color);
        font-weight: 600;
      }

      .category-filter-tree {
        display: flex;
        flex-direction: column;
        gap: 2px;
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

      @media (max-width: 767px) {
        .exercises-layout {
          flex-direction: column;
        }

        .filter-panel {
          width: 100%;
          position: static;
          border-bottom: 1px solid var(--surface-border);
          height: auto;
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
    <app-exercise-type-select-dialog
      [(visible)]="showTypeDialog"
      (typeSelected)="onTypeSelected($event)"
    />

    <p-toast />

    <div class="exercises-layout">
      <aside class="filter-panel">
        <div class="filter-section">
          <button class="clear-link" [class.active]="hasActiveFilters()" (click)="clearFilters()">
            {{ 'exercise.filter.clear' | translate }}
          </button>
        </div>

        <div class="filter-section">
          <div
            class="filter-section-header"
            role="button"
            tabindex="0"
            [attr.aria-expanded]="!categoriesSectionCollapsed()"
            (click)="onToggleCategoriesSection()"
            (keydown.enter)="onToggleCategoriesSection()"
          >
            <span class="filter-section-title">
              @if (categoriesSectionCollapsed() && selectedCategoryName()) {
                {{
                  'exercise.filter.categories_with_selection'
                    | translate: { name: selectedCategoryName() }
                }}
              } @else {
                {{ 'exercise.filter.categories' | translate }}
              }
            </span>
            <i
              class="pi section-chevron"
              [class.pi-chevron-right]="categoriesSectionCollapsed()"
              [class.pi-chevron-down]="!categoriesSectionCollapsed()"
            ></i>
          </div>
          @if (!categoriesSectionCollapsed()) {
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
          }
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'exercise.filter.difficulty' | translate }}</span>
          <div class="filter-chips">
            @for (d of difficultyValues; track d) {
              <button
                type="button"
                class="filter-chip"
                [class.filter-chip--active]="selectedDifficulties().has(d)"
                (click)="onDifficultyToggle(d)"
              >
                {{ '★'.repeat(d) }}
              </button>
            }
          </div>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'exercise.filter.type' | translate }}</span>
          <div class="filter-chips">
            @for (t of exerciseTypes; track t.value) {
              <button
                type="button"
                class="filter-chip filter-chip--icon"
                [class.filter-chip--active]="selectedTypes().has(t.value)"
                (click)="onTypeToggle(t.value)"
                [pTooltip]="t.labelKey | translate"
                tooltipPosition="right"
                [attr.aria-label]="t.labelKey | translate"
              >
                <i [class]="'pi ' + t.icon"></i>
              </button>
            }
          </div>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'exercise.filter.priority' | translate }}</span>
          <div class="filter-chips">
            @for (p of priorityOptions; track p.labelKey) {
              <button
                type="button"
                class="filter-chip"
                [class.filter-chip--active]="selectedPriorities().has(p.value)"
                (click)="onPriorityToggle(p.value)"
              >
                {{ p.chipLabel }}
              </button>
            }
          </div>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'exercise.filter.intensity' | translate }}</span>
          <div class="filter-chips">
            @for (v of intensityValues; track v) {
              <button
                type="button"
                class="filter-chip"
                [class.filter-chip--active]="selectedIntensities().has(v)"
                (click)="onIntensityToggle(v)"
                [pTooltip]="'exercise.physical_intensity.' + v | translate"
                tooltipPosition="right"
              >
                {{ v }}
              </button>
            }
          </div>
        </div>

        <div class="filter-divider"></div>

        <label class="filter-check-row">
          <p-toggleswitch
            [ngModel]="showWarmupOnly()"
            (ngModelChange)="showWarmupOnly.set($event)"
          />
          <span>{{ 'exercise.filter.warmup_only' | translate }}</span>
        </label>

        <div class="filter-divider"></div>

        <label class="filter-check-row">
          <p-toggleswitch [ngModel]="showArchived()" (ngModelChange)="showArchived.set($event)" />
          <span>{{ 'exercise.show_archived' | translate }}</span>
        </label>

        <label class="filter-check-row">
          <p-toggleswitch [ngModel]="showFavorites()" (ngModelChange)="showFavorites.set($event)" />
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
          <p-message
            severity="info"
            [text]="
              hasActiveFilters() || searchQuery()
                ? ('exercise.empty_filtered' | translate)
                : ('exercise.empty' | translate)
            "
          />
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
  readonly categoriesSectionCollapsed = signal<boolean>(
    localStorage.getItem(CATEGORIES_SECTION_COLLAPSED_KEY) === 'true',
  )
  readonly selectedDifficulties = signal<Set<number>>(new Set())
  readonly selectedTypes = signal<Set<string>>(new Set())
  readonly selectedPriorities = signal<Set<ManualPriority | null>>(new Set())
  readonly selectedIntensities = signal<Set<number>>(new Set())
  readonly showWarmupOnly = signal(false)
  readonly showArchived = signal(false)
  readonly showFavorites = signal(false)
  readonly searchQuery = signal('')
  readonly selectedExercise = signal<Exercise | null>(null)

  showTypeDialog = false

  readonly exerciseTypes = [
    { value: 'free', labelKey: 'exercise.type_free', icon: 'pi-pencil' },
    { value: 'strumming', labelKey: 'exercise.type_strumming', icon: 'pi-wave-pulse' },
    { value: 'chord_changes', labelKey: 'exercise.type_chord_changes', icon: 'pi-arrows-h' },
    { value: 'chord_progression', labelKey: 'exercise.type_chord_progression', icon: 'pi-list' },
    { value: 'scales', labelKey: 'exercise.type_scales', icon: 'pi-sort-alt' },
    { value: 'repertoire', labelKey: 'exercise.type_repertoire', icon: 'pi-book' },
    { value: 'fretboard_notes', labelKey: 'exercise.type_fretboard_notes', icon: 'pi-map' },
    { value: 'fretboard_sweep', labelKey: 'exercise.type_fretboard_sweep', icon: 'pi-arrows-v' },
    { value: 'degree_changes', labelKey: 'exercise.type_degree_changes', icon: 'pi-sitemap' },
    { value: 'sight_reading', labelKey: 'exercise.type_sight_reading', icon: 'pi-align-left' },
    { value: 'guitar_pro', labelKey: 'exercise.type_guitar_pro', icon: 'pi-file' },
    { value: 'spiderwalk', labelKey: 'exercise.type_spiderwalk', icon: 'pi-directions' },
    { value: 'looper', labelKey: 'exercise.type_looper', icon: 'pi-replay' },
  ]

  readonly priorityOptions: {
    value: ManualPriority | null
    labelKey: string
    chipLabel: string
  }[] = [
    { value: null, labelKey: 'exercise.priority_none', chipLabel: '—' },
    { value: 'low', labelKey: 'exercise.priority_low', chipLabel: 'Baja' },
    { value: 'normal', labelKey: 'exercise.priority_normal', chipLabel: 'Normal' },
    { value: 'high', labelKey: 'exercise.priority_high', chipLabel: 'Alta' },
  ]

  readonly difficultyValues = [1, 2, 3, 4, 5]

  readonly intensityValues = [0, 1, 2, 3, 4, 5]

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

  readonly selectedCategoryName = computed<string | null>(() => {
    const id = this.selectedCategoryId()
    if (!id) return null
    const find = (nodes: CategoryTreeNode[]): string | null => {
      for (const node of nodes) {
        if (node.id === id) return node.name
        const found = find(node.children)
        if (found) return found
      }
      return null
    }
    return find(this.categoryTree())
  })

  readonly filteredExercises = computed<Exercise[]>(() => {
    const q = this.searchQuery().trim().toLowerCase()
    const catIds = this.selectedCategoryIds()
    const diffs = this.selectedDifficulties()
    const types = this.selectedTypes()
    const pris = this.selectedPriorities()
    const ints = this.selectedIntensities()
    const warmup = this.showWarmupOnly()
    const archived = this.showArchived()
    const favs = this.showFavorites()

    return this.allExercises().filter((ex) => {
      if (!archived && ex.archived) return false
      if (favs && !ex.favorite) return false
      if (warmup && !ex.isWarmup) return false
      if (catIds.size > 0 && !ex.categories.some((c) => catIds.has(c.id))) return false
      if (diffs.size > 0 && !diffs.has(ex.difficulty)) return false
      if (types.size > 0 && !types.has(ex.type)) return false
      if (pris.size > 0 && !pris.has(ex.manualPriority ?? null)) return false
      if (ints.size > 0 && !ints.has(ex.physicalIntensity)) return false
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
      this.showWarmupOnly() ||
      this.showArchived() ||
      this.showFavorites(),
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
    next.has(id) ? next.delete(id) : next.add(id)
    this.categoryExpanded.set(next)
  }

  onToggleCategoriesSection(): void {
    const next = !this.categoriesSectionCollapsed()
    this.categoriesSectionCollapsed.set(next)
    localStorage.setItem(CATEGORIES_SECTION_COLLAPSED_KEY, String(next))
  }

  onDifficultyToggle(d: number): void {
    const next = new Set(this.selectedDifficulties())
    next.has(d) ? next.delete(d) : next.add(d)
    this.selectedDifficulties.set(next)
  }

  onTypeToggle(t: string): void {
    const next = new Set(this.selectedTypes())
    next.has(t) ? next.delete(t) : next.add(t)
    this.selectedTypes.set(next)
  }

  onPriorityToggle(p: ManualPriority | null): void {
    const next = new Set(this.selectedPriorities())
    next.has(p) ? next.delete(p) : next.add(p)
    this.selectedPriorities.set(next)
  }

  onIntensityToggle(v: number): void {
    const next = new Set(this.selectedIntensities())
    next.has(v) ? next.delete(v) : next.add(v)
    this.selectedIntensities.set(next)
  }

  clearFilters(): void {
    this.selectedCategoryId.set(null)
    this.selectedDifficulties.set(new Set())
    this.selectedTypes.set(new Set())
    this.selectedPriorities.set(new Set())
    this.selectedIntensities.set(new Set())
    this.showWarmupOnly.set(false)
    this.showArchived.set(false)
    this.showFavorites.set(false)
    this.searchQuery.set('')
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
