import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Toast } from 'primeng/toast'
import { Tooltip } from 'primeng/tooltip'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { MessageService } from 'primeng/api'
import { ExerciseService } from '../../application/exercise.service'
import { CategoryService } from '../../application/category.service'
import { PracticeService } from '../../application/practice.service'
import { IndexShellComponent } from '../shared/index-shell.component'
import { RowCardComponent } from '../shared/row-card.component'
import { GridCardComponent } from '../shared/grid-card.component'
import type { CardAction, MetaChip, TitleIcon } from '../shared/card.model'
import { ExerciseDetailComponent } from '../exercises/exercise-detail.component'
import { CategoryFilterNodeComponent } from '../exercises/category-filter-node.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { DifficultyFilterComponent } from '../shared/difficulty-filter.component'
import { isToggleSwitchTarget } from '../shared/toggle-switch.util'
import {
  QuickPracticeDurationDialogComponent,
  type QuickPracticeDuration,
} from './quick-practice-duration-dialog.component'
import type { Exercise } from '../../domain/exercise'
import type { CategoryTreeNode } from '../../domain/category'

/**
 * Practicar > Ejercicio — pick an Exercise and start a Quick Practice for
 * it right away, no Practice Template involved (ADR-0067). Filters
 * (category/difficulty/type/favorites), grid/list toggle, and the inline
 * "Ver" detail panel (issue #493) mirror exercises-page's conventions —
 * see specs/ui/quick-practice-page.spec.md.
 *
 * "Ver" opens the same inline app-exercise-detail panel exercises-page
 * uses (no URL change, so no back-button surprise landing on /exercises) —
 * with [readOnly]="true": no Variation management (Quick Practice always
 * practices the base Exercise, never a Variation, ADR-0067) and no
 * Attachment upload/delete (this is a look-don't-touch view, not a
 * management screen).
 */
@Component({
  selector: 'app-quick-practice-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Toast,
    Tooltip,
    ToggleSwitch,
    IndexShellComponent,
    RowCardComponent,
    GridCardComponent,
    ExerciseDetailComponent,
    CategoryFilterNodeComponent,
    FilterSectionComponent,
    DifficultyFilterComponent,
    QuickPracticeDurationDialogComponent,
  ],
  providers: [MessageService],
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
    <p-toast />
    <app-quick-practice-duration-dialog
      [visible]="showDurationDialog()"
      [exercise]="exerciseForDuration()"
      (visibleChange)="showDurationDialog.set($event)"
      (confirmed)="onDurationConfirmed($event)"
    />

    <app-index-shell
      titleKey="quick_practice.title"
      subtitleKey="quick_practice.subtitle"
      searchPlaceholderKey="quick_practice.search_placeholder"
      emptyKey="quick_practice.empty"
      emptyFilteredKey="quick_practice.empty_filtered"
      clearFiltersKey="quick_practice.filter.clear"
      newLabelKey=""
      viewGridAriaLabelKey="quick_practice.view_grid"
      viewListAriaLabelKey="quick_practice.view_list"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="filteredExercises().length > 0 || !!selectedExercise()"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      skeletonHeight="56px"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="searchQuery.set($event)"
      (clearFilters)="clearFilters()"
    >
      <div filters>
        <app-filter-section
          storageNamespace="quick-practice"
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
          storageNamespace="quick-practice"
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
          storageNamespace="quick-practice"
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

        <div class="filter-divider"></div>

        <div class="filter-check-row" (click)="onFavoritesToggleRowClick($event)">
          <p-toggleswitch [ngModel]="showFavorites()" (ngModelChange)="showFavorites.set($event)" />
          <span>{{ 'exercise.only_favorites' | translate }}</span>
        </div>
      </div>

      <ng-container index-content>
        @if (selectedExercise(); as ex) {
          <app-exercise-detail
            [exercise]="ex"
            [readOnly]="true"
            (closed)="selectedExercise.set(null)"
          />
        } @else if (viewMode() === 'list') {
          <div class="exercise-list">
            @for (ex of filteredExercises(); track ex.id) {
              <app-row-card
                [title]="ex.name"
                [titleIcon]="exerciseTitleIcon(ex)"
                [metaChips]="exerciseMetaChips(ex)"
                [actions]="exerciseActions(ex)"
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
                (cardClick)="selectedExercise.set(ex)"
              />
            }
          </div>
        }
      </ng-container>
    </app-index-shell>
  `,
})
export class QuickPracticePageComponent implements OnInit {
  private readonly exerciseService = inject(ExerciseService)
  private readonly categoryService = inject(CategoryService)
  private readonly practiceService = inject(PracticeService)
  private readonly messageService = inject(MessageService)
  private readonly router = inject(Router)
  private readonly t = inject(TranslateService)

  readonly allExercises = signal<Exercise[]>([])
  readonly loading = signal(true)
  readonly categoryTree = signal<CategoryTreeNode[]>([])
  readonly selectedCategoryId = signal<string | null>(null)
  readonly categoryExpanded = signal<Set<string>>(new Set())
  readonly selectedDifficulties = signal<Set<number>>(new Set())
  readonly selectedTypes = signal<Set<string>>(new Set())
  readonly showFavorites = signal(false)
  readonly searchQuery = signal('')
  readonly selectedExercise = signal<Exercise | null>(null)
  readonly viewMode = signal<'list' | 'grid'>('list')

  readonly exerciseForDuration = signal<Exercise | null>(null)
  readonly showDurationDialog = signal(false)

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
    const favs = this.showFavorites()
    const now = new Date()

    return this.allExercises().filter((ex) => {
      if (ex.archived) return false
      if (ex.temporaryBlockUntil && new Date(ex.temporaryBlockUntil) >= now) return false
      if (favs && !ex.favorite) return false
      if (catIds.size > 0 && !ex.categories.some((c) => catIds.has(c.id))) return false
      if (diffs.size > 0 && !diffs.has(ex.difficulty)) return false
      if (types.size > 0 && !types.has(ex.type)) return false
      if (q && !ex.name.toLowerCase().includes(q)) return false
      return true
    })
  })

  readonly hasActiveFilters = computed(
    () =>
      this.selectedCategoryId() !== null ||
      this.selectedDifficulties().size > 0 ||
      this.selectedTypes().size > 0 ||
      this.showFavorites(),
  )

  async ngOnInit(): Promise<void> {
    await Promise.all([this.load(), this.loadCategories()])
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
    return [
      {
        icon: 'pi pi-eye',
        ariaLabel: this.t.instant('exercise.detail'),
        tooltip: this.t.instant('exercise.detail'),
        onClick: () => this.selectedExercise.set(ex),
      },
      {
        icon: 'pi pi-play',
        ariaLabel: this.t.instant('quick_practice.play'),
        tooltip: this.t.instant('quick_practice.play'),
        severity: 'success',
        onClick: () => this.onPlay(ex),
      },
    ]
  }

  onPlay(ex: Exercise): void {
    this.exerciseForDuration.set(ex)
    this.showDurationDialog.set(true)
  }

  async onDurationConfirmed(data: QuickPracticeDuration): Promise<void> {
    const ex = this.exerciseForDuration()
    if (!ex) return
    this.showDurationDialog.set(false)
    try {
      const practice = await this.practiceService.startQuick(ex.id, data)
      void this.router.navigate(['/practices', practice.id, 'execute'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('quick_practice.start_error'),
      })
    } finally {
      this.exerciseForDuration.set(null)
    }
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

  onFavoritesToggleRowClick(event: MouseEvent): void {
    if (isToggleSwitchTarget(event)) return
    this.showFavorites.update((v) => !v)
  }

  clearFilters(): void {
    this.selectedCategoryId.set(null)
    this.selectedDifficulties.set(new Set())
    this.selectedTypes.set(new Set())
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
        summary: this.t.instant('quick_practice.list_load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  private async loadCategories(): Promise<void> {
    try {
      this.categoryTree.set(await this.categoryService.getAll())
    } catch {
      // non-critical — filter panel stays empty
    }
  }
}
