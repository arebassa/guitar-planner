import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { MessageService, ConfirmationService } from 'primeng/api'
import { IndexShellComponent } from '../shared/index-shell.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { RowCardComponent } from '../shared/row-card.component'
import type { CardAction, MetaChip } from '../shared/card.model'
import { TriadDrillService } from '../../application/triad-drill.service'
import { ScaleService } from '../../application/scale.service'
import type { TriadDrill, TriadDrillAdvanceMode } from '../../domain/triad-drill'
import type { Scale } from '../../domain/scale'

@Component({
  selector: 'app-library-triad-drills-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Toast,
    ConfirmDialog,
    IndexShellComponent,
    FilterSectionComponent,
    RowCardComponent,
  ],
  providers: [MessageService, ConfirmationService],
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
      titleKey="library.triad_drill.title"
      subtitleKey="library.triad_drill.subtitle"
      clearFiltersKey="library.triad_drill.filter.clear"
      searchPlaceholderKey="library.triad_drill.search_placeholder"
      emptyKey="library.triad_drill.empty"
      emptyFilteredKey="library.triad_drill.empty_filtered"
      newLabelKey="library.triad_drill.new"
      [showViewToggle]="false"
      [loading]="loading()"
      [hasItems]="filteredDrills().length > 0"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      (searchQueryChange)="searchQuery.set($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/triad-drills/new'])"
    >
      <ng-container filters>
        <app-filter-section
          storageNamespace="library.triad-drills"
          sectionKey="advance-mode"
          labelKey="library.triad_drill.filter.advance_mode"
          [summary]="selectedAdvanceModes().size || null"
        >
          <div class="quality-chips">
            @for (mode of advanceModeFilters; track mode) {
              <button
                class="quality-chip"
                type="button"
                [class.quality-chip--active]="selectedAdvanceModes().has(mode)"
                (click)="toggleAdvanceMode(mode)"
              >
                {{ 'library.triad_drill.advance.' + mode | translate }}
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
export class LibraryTriadDrillsPageComponent implements OnInit {
  readonly allDrills = signal<TriadDrill[]>([])
  readonly availableScales = signal<Scale[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly selectedAdvanceModes = signal<Set<TriadDrillAdvanceMode>>(new Set())

  readonly advanceModeFilters: TriadDrillAdvanceMode[] = ['bpm', 'manual']

  readonly filteredDrills = computed<TriadDrill[]>(() => {
    let result = this.allDrills()
    const q = this.searchQuery().trim().toLowerCase()
    if (q) result = result.filter((d) => d.name.toLowerCase().includes(q))
    if (this.selectedAdvanceModes().size > 0)
      result = result.filter((d) => this.selectedAdvanceModes().has(d.advanceMode))
    return result
  })

  readonly hasActiveFilters = computed<boolean>(
    () => this.searchQuery().trim().length > 0 || this.selectedAdvanceModes().size > 0,
  )

  readonly scaleNameById = computed<Map<string, string>>(
    () => new Map(this.availableScales().map((s) => [s.id, s.name])),
  )

  private readonly triadDrillService = inject(TriadDrillService)
  private readonly scaleService = inject(ScaleService)
  readonly router = inject(Router)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  ngOnInit(): void {
    this.loadData()
  }

  private async loadData(): Promise<void> {
    this.loading.set(true)
    try {
      const [drills, scales] = await Promise.all([
        this.triadDrillService.getAll(),
        this.scaleService.getAll(),
      ])
      this.allDrills.set(drills)
      this.availableScales.set(scales)
    } catch {
      this.messageService.add({
        severity: 'error',
        detail: this.t.instant('library.triad_drill.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  toggleAdvanceMode(mode: TriadDrillAdvanceMode): void {
    const next = new Set(this.selectedAdvanceModes())
    if (next.has(mode)) next.delete(mode)
    else next.add(mode)
    this.selectedAdvanceModes.set(next)
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedAdvanceModes.set(new Set())
  }

  editDrill(drill: TriadDrill): void {
    this.router.navigate(['/library/triad-drills', drill.id, 'edit'])
  }

  drillMetaChips(drill: TriadDrill): MetaChip[] {
    return [
      { label: this.scaleNameById().get(drill.scaleId) ?? drill.scaleId, severity: 'secondary' },
      {
        label: this.t.instant('library.triad_drill.advance.' + drill.advanceMode),
        severity: 'info',
      },
      {
        label: `${drill.selectedDegrees.length} ${this.t.instant('library.triad_drill.degrees_count_label')}`,
        severity: 'secondary',
      },
      {
        label: this.t.instant('library.triad_drill.inversion_mode.' + drill.inversionMode),
        severity: 'secondary',
      },
    ]
  }

  drillActions(drill: TriadDrill): CardAction[] {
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

  async duplicateDrill(drill: TriadDrill): Promise<void> {
    try {
      const copy = await this.triadDrillService.create({
        name: `${this.t.instant('library.triad_drill.duplicate_prefix')} ${drill.name}`,
        scaleId: drill.scaleId,
        selectedDegrees: [...drill.selectedDegrees],
        stringSets: [...drill.stringSets],
        inversionMode: drill.inversionMode,
        inversion: drill.inversion,
        fretFrom: drill.fretFrom,
        fretTo: drill.fretTo,
        sequenceLength: drill.sequenceLength,
        advanceMode: drill.advanceMode,
        beatsPerChord: drill.beatsPerChord,
      })
      await this.loadData()
      void this.router.navigate(['/library/triad-drills', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.triad_drill.duplicate_error'),
      })
    }
  }

  confirmDelete(drill: TriadDrill): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.triad_drill.delete_confirm', { name: drill.name }),
      header: this.t.instant('action.confirm'),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          await this.triadDrillService.delete(drill.id)
          this.loadData()
        } catch (err) {
          const affectedExercises =
            err instanceof HttpErrorResponse
              ? (err.error?.affectedExercises as number | undefined)
              : undefined
          if (affectedExercises !== undefined) {
            this.messageService.add({
              severity: 'error',
              summary: this.t.instant('library.triad_drill.delete_blocked', {
                name: drill.name,
                count: affectedExercises,
              }),
            })
          } else {
            this.messageService.add({
              severity: 'error',
              detail: this.t.instant('library.triad_drill.delete_error'),
            })
          }
        }
      },
    })
  }
}
