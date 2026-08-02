import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { IndexShellComponent } from '../shared/index-shell.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { RowCardComponent } from '../shared/row-card.component'
import type { CardAction, MetaChip } from '../shared/card.model'
import { TriadShapeDrillService } from '../../application/triad-shape-drill.service'
import type { TriadShapeDrill } from '../../domain/triad-shape-drill'

const TIMER_MODES = ['countdown', 'metronome', 'free'] as const

@Component({
  selector: 'app-library-triad-shape-drills-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Toast,
    ConfirmDialog,
    IndexShellComponent,
    FilterSectionComponent,
    RowCardComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .drill-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <app-index-shell
      titleKey="library.triad_shape_drill.title"
      subtitleKey="library.triad_shape_drill.subtitle"
      clearFiltersKey="library.triad_shape_drill.filter.clear"
      searchPlaceholderKey="library.triad_shape_drill.search_placeholder"
      emptyKey="library.triad_shape_drill.empty"
      emptyFilteredKey="library.triad_shape_drill.empty_filtered"
      newLabelKey="library.triad_shape_drill.new"
      [showViewToggle]="false"
      [loading]="loading()"
      [hasItems]="filteredDrills().length > 0"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      (searchQueryChange)="searchQuery.set($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/triad-shape-drills/new'])"
    >
      <ng-container filters>
        <app-filter-section
          storageNamespace="library.triad-shape-drills"
          sectionKey="timer-mode"
          labelKey="library.triad_shape_drill.filter.timer_mode"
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
                {{ 'library.triad_shape_drill.timer.' + mode | translate }}
              </button>
            }
          </div>
        </app-filter-section>
      </ng-container>

      <ng-container index-content>
        <div class="drill-list">
          @for (drill of filteredDrills(); track drill.id) {
            <app-row-card
              [title]="drill.name"
              [metaChips]="drillMetaChips(drill)"
              [actions]="drillActions(drill)"
              (rowClick)="editDrill(drill)"
            />
          }
        </div>
      </ng-container>
    </app-index-shell>
  `,
})
export class LibraryTriadShapeDrillsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly service = inject(TriadShapeDrillService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly allDrills = signal<TriadShapeDrill[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly selectedTimerModes = signal<Set<string>>(new Set())

  readonly timerModes = TIMER_MODES

  readonly filteredDrills = computed<TriadShapeDrill[]>(() => {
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

  fretRangeLabel(drill: TriadShapeDrill): string {
    return `${drill.fretFrom}–${drill.fretTo}`
  }

  poolSizeLabel(drill: TriadShapeDrill): string {
    return `${drill.roots.length}×${drill.qualities.length}×${drill.stringSets.length}×${drill.inversions.length}`
  }

  editDrill(drill: TriadShapeDrill): void {
    void this.router.navigate(['/library/triad-shape-drills', drill.id, 'edit'])
  }

  drillMetaChips(drill: TriadShapeDrill): MetaChip[] {
    return [
      { label: this.fretRangeLabel(drill), severity: 'secondary' },
      {
        label: this.t.instant('library.triad_shape_drill.timer.' + drill.timer.mode),
        severity: 'info',
      },
      { label: this.poolSizeLabel(drill), severity: 'secondary' },
    ]
  }

  drillActions(drill: TriadShapeDrill): CardAction[] {
    return [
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

  async duplicateDrill(drill: TriadShapeDrill): Promise<void> {
    try {
      const copy = await this.service.create({
        name: `${this.t.instant('library.triad_shape_drill.duplicate_prefix')} ${drill.name}`,
        roots: [...drill.roots],
        qualities: [...drill.qualities],
        stringSets: [...drill.stringSets],
        inversions: [...drill.inversions],
        fretFrom: drill.fretFrom,
        fretTo: drill.fretTo,
        sequenceLength: drill.sequenceLength,
        timer: drill.timer,
        beatsPerShape: drill.beatsPerShape,
      })
      await this.load()
      void this.router.navigate(['/library/triad-shape-drills', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.triad_shape_drill.duplicate_error'),
      })
    }
  }

  confirmDelete(drill: TriadShapeDrill): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.triad_shape_drill.delete_confirm', { name: drill.name }),
      accept: async () => {
        try {
          await this.service.delete(drill.id)
          await this.load()
        } catch (err) {
          const affectedExercises =
            err instanceof HttpErrorResponse
              ? (err.error?.affectedExercises as number | undefined)
              : undefined
          if (affectedExercises !== undefined) {
            this.messageService.add({
              severity: 'error',
              summary: this.t.instant('library.triad_shape_drill.delete_blocked', {
                name: drill.name,
                count: affectedExercises,
              }),
            })
          } else {
            this.messageService.add({
              severity: 'error',
              summary: this.t.instant('common.error'),
              detail: this.t.instant('library.triad_shape_drill.delete_error'),
            })
          }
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
        detail: this.t.instant('library.triad_shape_drill.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
