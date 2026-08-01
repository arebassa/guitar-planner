import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslateService } from '@ngx-translate/core'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { ExerciseService } from '../../application/exercise.service'
import { PracticeService } from '../../application/practice.service'
import { IndexShellComponent } from '../shared/index-shell.component'
import { RowCardComponent } from '../shared/row-card.component'
import type { CardAction, MetaChip, TitleIcon } from '../shared/card.model'
import { ExerciseDetailComponent } from '../exercises/exercise-detail.component'
import {
  QuickPracticeDurationDialogComponent,
  type QuickPracticeDuration,
} from './quick-practice-duration-dialog.component'
import type { Exercise } from '../../domain/exercise'

/**
 * Practicar > Ejercicio — pick an Exercise and start a Quick Practice for
 * it right away, no Practice Template involved (ADR-0067). Minimal version
 * (issue #492): search only, list view only. Category/difficulty/type/
 * favorite filters and the grid view toggle land in a follow-up issue —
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
    Toast,
    IndexShellComponent,
    RowCardComponent,
    ExerciseDetailComponent,
    QuickPracticeDurationDialogComponent,
  ],
  providers: [MessageService],
  styles: [
    `
      .exercise-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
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
      [showViewToggle]="false"
      [showClearFilters]="false"
      [loading]="loading()"
      [hasItems]="filteredExercises().length > 0 || !!selectedExercise()"
      [hasActiveFilters]="false"
      [searchQuery]="searchQuery()"
      skeletonHeight="56px"
      (searchQueryChange)="searchQuery.set($event)"
    >
      <ng-container index-content>
        @if (selectedExercise(); as ex) {
          <app-exercise-detail
            [exercise]="ex"
            [readOnly]="true"
            (closed)="selectedExercise.set(null)"
          />
        } @else {
          <div class="exercise-list">
            @for (ex of filteredExercises(); track ex.id) {
              <app-row-card
                [title]="ex.name"
                [titleIcon]="exerciseTitleIcon(ex)"
                [metaChips]="exerciseMetaChips(ex)"
                [actions]="exerciseActions(ex)"
                (rowClick)="onView(ex)"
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
  private readonly practiceService = inject(PracticeService)
  private readonly messageService = inject(MessageService)
  private readonly router = inject(Router)
  private readonly t = inject(TranslateService)

  readonly allExercises = signal<Exercise[]>([])
  readonly loading = signal(true)
  readonly searchQuery = signal('')
  readonly exerciseForDuration = signal<Exercise | null>(null)
  readonly showDurationDialog = signal(false)
  readonly selectedExercise = signal<Exercise | null>(null)

  readonly filteredExercises = computed<Exercise[]>(() => {
    const q = this.searchQuery().trim().toLowerCase()
    const now = new Date()
    return this.allExercises().filter((ex) => {
      if (ex.archived) return false
      if (ex.temporaryBlockUntil && new Date(ex.temporaryBlockUntil) >= now) return false
      if (q && !ex.name.toLowerCase().includes(q)) return false
      return true
    })
  })

  async ngOnInit(): Promise<void> {
    await this.load()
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
        onClick: () => this.onView(ex),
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

  onView(ex: Exercise): void {
    this.selectedExercise.set(ex)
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
}
