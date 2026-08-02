import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Tooltip } from 'primeng/tooltip'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ExerciseService } from '../../application/exercise.service'
import { CategoryService } from '../../application/category.service'
import { IndexShellComponent } from '../shared/index-shell.component'
import { RowCardComponent } from '../shared/row-card.component'
import { GridCardComponent } from '../shared/grid-card.component'
import type { CardAction, MetaChip, TitleIcon } from '../shared/card.model'
import { ExerciseDetailComponent } from './exercise-detail.component'
import { ExerciseTypeSelectDialogComponent } from './exercise-type-select-dialog.component'
import { CategoryFilterNodeComponent } from './category-filter-node.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { isToggleSwitchTarget } from '../shared/toggle-switch.util'
import { DifficultyFilterComponent } from '../shared/difficulty-filter.component'
import type { Exercise, ManualPriority } from '../../domain/exercise'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-exercises-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    ConfirmDialog,
    Toast,
    Tooltip,
    ToggleSwitch,
    IndexShellComponent,
    RowCardComponent,
    GridCardComponent,
    ExerciseDetailComponent,
    ExerciseTypeSelectDialogComponent,
    CategoryFilterNodeComponent,
    FilterSectionComponent,
    DifficultyFilterComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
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

      .category-filter-tree {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .exercise-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .exercise-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 12px;
      }
    `,
  ],
  template: `
    <app-exercise-type-select-dialog
      [(visible)]="showTypeDialog"
      (typeSelected)="onTypeSelected($event)"
    />

    <p-toast />
    <p-confirmdialog />

    <app-index-shell
      titleKey="exercise.title"
      subtitleKey="exercise.subtitle"
      searchPlaceholderKey="exercise.search_placeholder"
      emptyKey="exercise.empty"
      emptyFilteredKey="exercise.empty_filtered"
      clearFiltersKey="exercise.filter.clear"
      newLabelKey="exercise.add"
      viewGridAriaLabelKey="exercise.view_grid"
      viewListAriaLabelKey="exercise.view_list"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="filteredExercises().length > 0 || !!selectedExercise()"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      skeletonHeight="56px"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="searchQuery.set($event)"
      (clearFilters)="clearFilters()"
      (create)="showTypeDialog = true"
    >
      <div filters>
        <app-filter-section
          storageNamespace="exercises"
          sectionKey="categories"
          labelKey="exercise.filter.categories"
          [summary]="selectedCategoryName()"
        >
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
        </app-filter-section>

        <app-filter-section
          storageNamespace="exercises"
          sectionKey="difficulty"
          labelKey="filter.difficulty"
          [summary]="selectedDifficulties().size || null"
        >
          <app-difficulty-filter
            [selectedDifficulties]="selectedDifficulties()"
            (difficultyToggled)="onDifficultyToggle($event)"
          />
        </app-filter-section>

        <app-filter-section
          storageNamespace="exercises"
          sectionKey="type"
          labelKey="exercise.filter.type"
          [summary]="selectedTypes().size || null"
        >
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
        </app-filter-section>

        <app-filter-section
          storageNamespace="exercises"
          sectionKey="priority"
          labelKey="exercise.filter.priority"
          [summary]="selectedPriorities().size || null"
        >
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
        </app-filter-section>

        <app-filter-section
          storageNamespace="exercises"
          sectionKey="intensity"
          labelKey="exercise.filter.intensity"
          [summary]="selectedIntensities().size || null"
        >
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
        </app-filter-section>

        <div class="filter-divider"></div>

        <div class="filter-check-row" (click)="onWarmupToggleRowClick($event)">
          <p-toggleswitch
            [ngModel]="showWarmupOnly()"
            (ngModelChange)="showWarmupOnly.set($event)"
          />
          <span>{{ 'exercise.filter.warmup_only' | translate }}</span>
        </div>

        <div class="filter-divider"></div>

        <div class="filter-check-row" (click)="onArchivedToggleRowClick($event)">
          <p-toggleswitch [ngModel]="showArchived()" (ngModelChange)="showArchived.set($event)" />
          <span>{{ 'exercise.show_archived' | translate }}</span>
        </div>

        <div class="filter-check-row" (click)="onFavoritesToggleRowClick($event)">
          <p-toggleswitch [ngModel]="showFavorites()" (ngModelChange)="showFavorites.set($event)" />
          <span>{{ 'exercise.only_favorites' | translate }}</span>
        </div>
      </div>

      <ng-container index-content>
        @if (selectedExercise(); as ex) {
          <app-exercise-detail [exercise]="ex" (closed)="selectedExercise.set(null)" />
        } @else if (viewMode() === 'list') {
          <div class="exercise-list">
            @for (ex of filteredExercises(); track ex.id) {
              <app-row-card
                [title]="ex.name"
                [titleIcon]="exerciseTitleIcon(ex)"
                [metaChips]="exerciseMetaChips(ex)"
                [actions]="exerciseActions(ex)"
                [dimmed]="ex.archived"
                (rowClick)="selectedExercise.set(ex)"
              />
            }
          </div>
        } @else {
          <div class="exercise-grid">
            @for (ex of filteredExercises(); track ex.id) {
              <app-grid-card
                [title]="ex.name"
                [titleIcon]="exerciseTitleIcon(ex)"
                [metaChips]="exerciseMetaChips(ex)"
                [actions]="exerciseActions(ex)"
                [dimmed]="ex.archived"
                (cardClick)="selectedExercise.set(ex)"
              />
            }
          </div>
        }
      </ng-container>
    </app-index-shell>
  `,
})
export class ExercisesPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly exerciseService = inject(ExerciseService)
  private readonly categoryService = inject(CategoryService)
  private readonly messageService = inject(MessageService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly t = inject(TranslateService)

  readonly allExercises = signal<Exercise[]>([])
  readonly loading = signal(true)
  readonly categoryTree = signal<CategoryTreeNode[]>([])
  readonly selectedCategoryId = signal<string | null>(null)
  readonly categoryExpanded = signal<Set<string>>(new Set())
  readonly selectedDifficulties = signal<Set<number>>(new Set())
  readonly selectedTypes = signal<Set<string>>(new Set())
  readonly selectedPriorities = signal<Set<ManualPriority | null>>(new Set())
  readonly selectedIntensities = signal<Set<number>>(new Set())
  readonly showWarmupOnly = signal(false)
  readonly showArchived = signal(false)
  readonly showFavorites = signal(false)
  readonly searchQuery = signal('')
  readonly selectedExercise = signal<Exercise | null>(null)
  readonly viewMode = signal<'list' | 'grid'>('list')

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
    { value: 'caged', labelKey: 'exercise.type_caged', icon: 'pi-th-large' },
    { value: 'triad_shapes', labelKey: 'exercise.type_triad_shapes', icon: 'pi-compass' },
    { value: 'triad_changes', labelKey: 'exercise.type_triad_changes', icon: 'pi-sitemap' },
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

  confirmArchive(id: string): void {
    const exercise = this.allExercises().find((e) => e.id === id)
    if (!exercise) return
    this.confirmationService.confirm({
      header: this.t.instant('exercise.archive_confirm_header'),
      message: this.t.instant('exercise.archive_confirm_message', { name: exercise.name }),
      icon: 'pi pi-exclamation-triangle',
      accept: async () => {
        try {
          await this.exerciseService.archive(id)
          this.messageService.add({
            severity: 'success',
            summary: this.t.instant('exercise.archived_ok'),
          })
          await this.load()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('exercise.archive_error'),
          })
        }
      },
    })
  }

  confirmDelete(id: string): void {
    const exercise = this.allExercises().find((e) => e.id === id)
    if (!exercise) return
    this.confirmationService.confirm({
      header: this.t.instant('exercise.delete_confirm_header'),
      message: this.t.instant('exercise.delete_confirm_message', { name: exercise.name }),
      icon: 'pi pi-exclamation-triangle',
      accept: async () => {
        try {
          await this.exerciseService.delete(id)
          this.messageService.add({
            severity: 'success',
            summary: this.t.instant('exercise.deleted_ok'),
          })
          await this.load()
        } catch (err) {
          const codes =
            err instanceof HttpErrorResponse
              ? (err.error?.codes as string[] | undefined)
              : undefined
          if (codes?.length) {
            const reasons = codes
              .map((c) => this.t.instant('exercise.delete_blocked_reason.' + c))
              .join(' y ')
            this.messageService.add({
              severity: 'error',
              summary: this.t.instant('exercise.delete_blocked', { name: exercise.name, reasons }),
            })
          } else {
            this.messageService.add({
              severity: 'error',
              summary: this.t.instant('exercise.delete_error'),
            })
          }
        }
      },
    })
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

  onWarmupToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    this.showWarmupOnly.update((v) => !v)
  }

  onArchivedToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    this.showArchived.update((v) => !v)
  }

  onFavoritesToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    this.showFavorites.update((v) => !v)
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

  exerciseTitleIcon(ex: Exercise): TitleIcon | null {
    return ex.favorite ? { icon: 'pi pi-star-fill', color: 'var(--warning-color)' } : null
  }

  exerciseMetaChips(ex: Exercise): MetaChip[] {
    return [
      { label: this.t.instant('exercise.type_' + ex.type), severity: 'secondary' },
      { label: '★'.repeat(ex.difficulty) },
    ]
  }

  exerciseActions(ex: Exercise): CardAction[] {
    const actions: CardAction[] = [
      {
        icon: 'pi pi-eye',
        ariaLabel: this.t.instant('exercise.detail'),
        onClick: () => this.selectedExercise.set(ex),
      },
      {
        icon: 'pi pi-pencil',
        ariaLabel: this.t.instant('exercise.edit_btn'),
        onClick: () => this.onEdit(ex),
      },
      {
        icon: 'pi pi-copy',
        ariaLabel: this.t.instant('exercise.duplicate'),
        onClick: () => void this.onDuplicate(ex.id),
      },
    ]
    if (!ex.archived) {
      actions.push({
        icon: 'pi pi-inbox',
        ariaLabel: this.t.instant('exercise.archive'),
        severity: 'danger',
        onClick: () => this.confirmArchive(ex.id),
      })
    }
    actions.push({
      icon: 'pi pi-trash',
      ariaLabel: this.t.instant('exercise.delete_btn'),
      severity: 'danger',
      onClick: () => this.confirmDelete(ex.id),
    })
    return actions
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
