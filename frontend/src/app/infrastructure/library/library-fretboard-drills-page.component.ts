import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { LibraryIndexShellComponent } from '../shared/library-index-shell.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { LibraryGridCardComponent } from '../shared/library-grid-card.component'
import { LibraryRowCardComponent } from '../shared/library-row-card.component'
import type { CardAction, MetaChip } from '../shared/library-card.model'
import { FretboardDrillService } from '../../application/fretboard-drill.service'
import type { FretboardDrill } from '../../domain/fretboard-drill'

const TIMER_MODES = ['countdown', 'metronome', 'free'] as const

@Component({
  selector: 'app-library-fretboard-drills-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Toast,
    ConfirmDialog,
    LibraryIndexShellComponent,
    FilterSectionComponent,
    LibraryGridCardComponent,
    LibraryRowCardComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .drill-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .drill-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 12px;
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <app-library-index-shell
      titleKey="library.fretboard_drill.title"
      subtitleKey="library.fretboard_drill.subtitle"
      clearFiltersKey="library.fretboard_drill.filter.clear"
      searchPlaceholderKey="library.fretboard_drill.search_placeholder"
      emptyKey="library.fretboard_drill.empty"
      emptyFilteredKey="library.fretboard_drill.empty_filtered"
      newLabelKey="library.fretboard_drill.new"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="filteredDrills().length > 0"
      [hasActiveFilters]="hasActiveFilters() || !!searchQuery()"
      [searchQuery]="searchQuery()"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="onSearch($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/fretboard-drills/new'])"
    >
      <ng-container filters>
        <app-filter-section
          storageNamespace="library.fretboard-drills"
          sectionKey="timer-mode"
          labelKey="library.fretboard_drill.filter.timer_mode"
          [summary]="selectedTimerModes().size || null"
        >
          <div class="quality-chips">
            @for (mode of timerModes; track mode) {
              <button
                type="button"
                class="quality-chip"
                [class.quality-chip--active]="selectedTimerModes().has(mode)"
                (click)="toggleTimerMode(mode)"
              >
                {{ 'library.fretboard_drill.timer.' + mode | translate }}
              </button>
            }
          </div>
        </app-filter-section>
      </ng-container>

      <ng-container index-content>
        @if (viewMode() === 'list') {
          <div class="drill-list">
            @for (drill of filteredDrills(); track drill.id) {
              <app-library-row-card
                [title]="drill.name"
                [metaChips]="drillMetaChips(drill)"
                [actions]="drillActions(drill)"
                (rowClick)="viewDrill(drill)"
              />
            }
          </div>
        } @else {
          <div class="drill-grid">
            @for (drill of filteredDrills(); track drill.id) {
              <app-library-grid-card
                [title]="drill.name"
                [metaLines]="[
                  fretRangeLabel(drill),
                  'library.fretboard_drill.timer.' + drill.timer.mode | translate,
                ]"
                (cardClick)="viewDrill(drill)"
              >
                <p-button
                  actions
                  [text]="true"
                  severity="secondary"
                  icon="pi pi-eye"
                  [ariaLabel]="'action.view' | translate"
                  (onClick)="viewDrill(drill)"
                />
                <p-button
                  actions
                  [text]="true"
                  severity="secondary"
                  icon="pi pi-pencil"
                  [ariaLabel]="'action.edit' | translate"
                  (onClick)="editDrill(drill)"
                />
                <p-button
                  actions
                  [text]="true"
                  severity="secondary"
                  icon="pi pi-copy"
                  [ariaLabel]="'action.duplicate' | translate"
                  (onClick)="duplicateDrill(drill)"
                />
                <p-button
                  actions
                  [text]="true"
                  severity="danger"
                  icon="pi pi-trash"
                  [ariaLabel]="'action.delete' | translate"
                  (onClick)="confirmDelete(drill)"
                />
              </app-library-grid-card>
            }
          </div>
        }
      </ng-container>
    </app-library-index-shell>
  `,
})
export class LibraryFretboardDrillsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly service = inject(FretboardDrillService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly allDrills = signal<FretboardDrill[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly selectedTimerModes = signal<Set<string>>(new Set())

  readonly timerModes = TIMER_MODES

  readonly filteredDrills = computed<FretboardDrill[]>(() => {
    const q = this.searchQuery().trim().toLowerCase()
    const modes = this.selectedTimerModes()
    return this.allDrills().filter((d) => {
      if (q && !d.name.toLowerCase().includes(q)) return false
      if (modes.size > 0 && !modes.has(d.timer.mode)) return false
      return true
    })
  })

  readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.selectedTimerModes().size > 0,
  )

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  onSearch(q: string): void {
    this.searchQuery.set(q)
  }

  toggleTimerMode(mode: string): void {
    const next = new Set(this.selectedTimerModes())
    if (next.has(mode)) next.delete(mode)
    else next.add(mode)
    this.selectedTimerModes.set(next)
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedTimerModes.set(new Set())
  }

  fretRangeLabel(drill: FretboardDrill): string {
    return `${drill.fretFrom}–${drill.fretTo}`
  }

  stringsLabel(drill: FretboardDrill): string {
    return `${drill.strings.length} ${this.t.instant('library.fretboard_drill.strings_label')}`
  }

  editDrill(drill: FretboardDrill): void {
    void this.router.navigate(['/library/fretboard-drills', drill.id, 'edit'])
  }

  viewDrill(drill: FretboardDrill): void {
    void this.router.navigate(['/library/fretboard-drills', drill.id])
  }

  drillMetaChips(drill: FretboardDrill): MetaChip[] {
    const chips: MetaChip[] = [
      { label: this.fretRangeLabel(drill), severity: 'secondary' },
      {
        label: this.t.instant('library.fretboard_drill.timer.' + drill.timer.mode),
        severity: 'info',
      },
      { label: this.stringsLabel(drill), severity: 'secondary' },
    ]
    if (drill.noteCount !== null) {
      chips.push({
        label: `${drill.noteCount} ${this.t.instant('library.fretboard_drill.notes_count_label')}`,
        severity: 'secondary',
      })
    }
    return chips
  }

  drillActions(drill: FretboardDrill): CardAction[] {
    return [
      {
        icon: 'pi pi-eye',
        ariaLabel: this.t.instant('action.view'),
        onClick: () => this.viewDrill(drill),
      },
      {
        icon: 'pi pi-pencil',
        ariaLabel: this.t.instant('action.edit'),
        onClick: () => this.editDrill(drill),
      },
      {
        icon: 'pi pi-copy',
        ariaLabel: this.t.instant('action.duplicate'),
        onClick: () => void this.duplicateDrill(drill),
      },
      {
        icon: 'pi pi-trash',
        ariaLabel: this.t.instant('action.delete'),
        severity: 'danger',
        onClick: () => this.confirmDelete(drill),
      },
    ]
  }

  async duplicateDrill(drill: FretboardDrill): Promise<void> {
    try {
      const copy = await this.service.create({
        name: `${this.t.instant('library.fretboard_drill.duplicate_prefix')} ${drill.name}`,
        fretFrom: drill.fretFrom,
        fretTo: drill.fretTo,
        strings: [...drill.strings],
        allowedNotes: [...drill.allowedNotes],
        noteCount: drill.noteCount,
        timer: drill.timer,
        answerMode: drill.answerMode,
        onWrongAnswer: drill.onWrongAnswer,
      })
      await this.load()
      void this.router.navigate(['/library/fretboard-drills', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.fretboard_drill.duplicate_error'),
      })
    }
  }

  confirmDelete(drill: FretboardDrill): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.fretboard_drill.delete_confirm', { name: drill.name }),
      accept: async () => {
        try {
          const result = await this.service.delete(drill.id)
          if (result.affectedExercises > 0) {
            this.messageService.add({
              severity: 'warn',
              summary: this.t.instant('library.fretboard_drill.deleted'),
              detail: this.t.instant('library.fretboard_drill.delete_affected', {
                count: result.affectedExercises,
              }),
              life: 6000,
            })
          }
          await this.load()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.fretboard_drill.delete_error'),
          })
        }
      },
    })
  }

  private async load(): Promise<void> {
    this.loading.set(true)
    try {
      this.allDrills.set(await this.service.getAll())
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.fretboard_drill.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
