import { Component, Input, Output, EventEmitter } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Checkbox } from 'primeng/checkbox'
import { ToggleSwitch } from 'primeng/toggleswitch'
import { CategoryFilterNodeComponent } from './category-filter-node.component'
import { EXERCISE_TYPES } from '../../domain/exercise-type'
import type { ManualPriority } from '../../domain/exercise'
import type { CategoryTreeNode } from '../../domain/category'

@Component({
  selector: 'app-exercise-filter-panel',
  standalone: true,
  imports: [FormsModule, TranslatePipe, Checkbox, ToggleSwitch, CategoryFilterNodeComponent],
  styles: [
    `
      :host {
        display: block;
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
    `,
  ],
  template: `
    <div class="filter-section">
      <button class="clear-btn" [class.active]="hasActiveFilters" (click)="clearFilters.emit()">
        {{ 'exercise.filter.clear' | translate }}
      </button>
    </div>

    <div class="filter-section">
      <span class="filter-section-title">{{ 'exercise.filter.categories' | translate }}</span>
      <div class="category-filter-tree">
        @for (node of categoryTree; track node.id) {
          <app-category-filter-node
            [node]="node"
            [expanded]="categoryExpanded"
            [selectedId]="selectedCategoryId"
            [depth]="0"
            (toggleExpand)="categoryToggleExpand.emit($event)"
            (selectCategory)="selectCategory.emit($event)"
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
            [ngModel]="selectedDifficulties.has(d)"
            (ngModelChange)="difficultyToggle.emit(d)"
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
      @for (typeId of exerciseTypes; track typeId) {
        <label class="filter-check-row" [for]="'type-' + typeId">
          <p-checkbox
            [binary]="true"
            [ngModel]="selectedTypes.has(typeId)"
            (ngModelChange)="typeToggle.emit(typeId)"
            [inputId]="'type-' + typeId"
          />
          <span>{{ 'exercise.type_' + typeId | translate }}</span>
        </label>
      }
    </div>

    <div class="filter-section">
      <span class="filter-section-title">{{ 'exercise.filter.priority' | translate }}</span>
      @for (p of priorityOptions; track p.labelKey) {
        <label class="filter-check-row" [for]="'prio-' + p.labelKey">
          <p-checkbox
            [binary]="true"
            [ngModel]="selectedPriorities.has(p.value)"
            (ngModelChange)="priorityToggle.emit(p.value)"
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
            [ngModel]="selectedIntensities.has(v)"
            (ngModelChange)="intensityToggle.emit(v)"
            [inputId]="'int-' + v"
          />
          <span class="difficulty-label">{{ 'exercise.physical_intensity.' + v | translate }}</span>
        </label>
      }
    </div>

    <div class="filter-divider"></div>

    <label class="filter-check-row" for="toggle-warmup">
      <p-toggleswitch
        [ngModel]="showWarmupOnly"
        (ngModelChange)="showWarmupOnlyChange.emit($event)"
        inputId="toggle-warmup"
      />
      <span>{{ 'exercise.filter.warmup_only' | translate }}</span>
    </label>

    <div class="filter-divider"></div>

    <label class="filter-check-row" for="toggle-archived">
      <p-toggleswitch
        [ngModel]="showArchived"
        (ngModelChange)="showArchivedChange.emit($event)"
        inputId="toggle-archived"
      />
      <span>{{ 'exercise.show_archived' | translate }}</span>
    </label>

    <label class="filter-check-row" for="toggle-favorites">
      <p-toggleswitch
        [ngModel]="showFavorites"
        (ngModelChange)="showFavoritesChange.emit($event)"
        inputId="toggle-favorites"
      />
      <span>{{ 'exercise.only_favorites' | translate }}</span>
    </label>
  `,
})
export class ExerciseFilterPanelComponent {
  @Input() categoryTree: CategoryTreeNode[] = []
  @Input() selectedCategoryId: string | null = null
  @Input() categoryExpanded: Set<string> = new Set()
  @Input() selectedDifficulties: Set<number> = new Set()
  @Input() selectedTypes: Set<string> = new Set()
  @Input() selectedPriorities: Set<ManualPriority | null> = new Set()
  @Input() selectedIntensities: Set<number> = new Set()
  @Input() showArchived = false
  @Input() showFavorites = false
  @Input() showWarmupOnly = false
  @Input() hasActiveFilters = false

  @Output() clearFilters = new EventEmitter<void>()
  @Output() categoryToggleExpand = new EventEmitter<string>()
  @Output() selectCategory = new EventEmitter<string | null>()
  @Output() difficultyToggle = new EventEmitter<number>()
  @Output() typeToggle = new EventEmitter<string>()
  @Output() priorityToggle = new EventEmitter<ManualPriority | null>()
  @Output() intensityToggle = new EventEmitter<number>()
  @Output() showArchivedChange = new EventEmitter<boolean>()
  @Output() showFavoritesChange = new EventEmitter<boolean>()
  @Output() showWarmupOnlyChange = new EventEmitter<boolean>()

  readonly exerciseTypes = EXERCISE_TYPES as unknown as string[]
  readonly difficultyValues = [1, 2, 3, 4, 5]
  readonly intensityValues = [0, 1, 2, 3, 4, 5]

  readonly priorityOptions: { value: ManualPriority | null; labelKey: string }[] = [
    { value: null, labelKey: 'exercise.priority_none' },
    { value: 'low', labelKey: 'exercise.priority_low' },
    { value: 'normal', labelKey: 'exercise.priority_normal' },
    { value: 'high', labelKey: 'exercise.priority_high' },
  ]
}
