import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { MessageService, ConfirmationService } from 'primeng/api'
import { LibraryIndexShellComponent } from '../shared/library-index-shell.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { LibraryGridCardComponent } from '../shared/library-grid-card.component'
import { LibraryRowCardComponent } from '../shared/library-row-card.component'
import type { CardAction, MetaChip } from '../shared/library-card.model'
import { DegreesDrillService } from '../../application/degrees-drill.service'
import { ScaleService } from '../../application/scale.service'
import type { DegreesDrill, AdvanceMode } from '../../domain/degrees-drill'
import type { Scale } from '../../domain/scale'

@Component({
  selector: 'app-library-degrees-drills-page',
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
  providers: [MessageService, ConfirmationService],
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
      titleKey="library.degrees_drill.title"
      subtitleKey="library.degrees_drill.subtitle"
      clearFiltersKey="library.degrees_drill.filter.clear"
      searchPlaceholderKey="library.degrees_drill.search_placeholder"
      emptyKey="library.degrees_drill.empty"
      emptyFilteredKey="library.degrees_drill.empty_filtered"
      newLabelKey="library.degrees_drill.new"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="filteredDrills().length > 0"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="searchQuery.set($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/degrees-drills/new'])"
    >
      <ng-container filters>
        <app-filter-section
          storageNamespace="library.degrees-drills"
          sectionKey="advance-mode"
          labelKey="library.degrees_drill.filter.advance_mode"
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
                {{ 'library.degrees_drill.advance.' + mode | translate }}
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
                  scaleNameById().get(drill.scaleId) ?? drill.scaleId,
                  'library.degrees_drill.advance.' + drill.advanceMode | translate,
                  drill.sequenceLength +
                    ' ' +
                    ('library.degrees_drill.sequence_length_label' | translate),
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
export class LibraryDegreesDrillsPageComponent implements OnInit {
  readonly allDrills = signal<DegreesDrill[]>([])
  readonly availableScales = signal<Scale[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly selectedAdvanceModes = signal<Set<AdvanceMode>>(new Set())

  readonly advanceModeFilters: AdvanceMode[] = ['bpm', 'manual']

  readonly filteredDrills = computed<DegreesDrill[]>(() => {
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

  private readonly degreesDrillService = inject(DegreesDrillService)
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
        this.degreesDrillService.getAll(),
        this.scaleService.getAll(),
      ])
      this.allDrills.set(drills)
      this.availableScales.set(scales)
    } catch {
      this.messageService.add({
        severity: 'error',
        detail: this.t.instant('library.degrees_drill.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  toggleAdvanceMode(mode: AdvanceMode): void {
    const next = new Set(this.selectedAdvanceModes())
    if (next.has(mode)) next.delete(mode)
    else next.add(mode)
    this.selectedAdvanceModes.set(next)
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedAdvanceModes.set(new Set())
  }

  editDrill(drill: DegreesDrill): void {
    this.router.navigate(['/library/degrees-drills', drill.id, 'edit'])
  }

  viewDrill(drill: DegreesDrill): void {
    this.router.navigate(['/library/degrees-drills', drill.id])
  }

  drillMetaChips(drill: DegreesDrill): MetaChip[] {
    return [
      { label: this.scaleNameById().get(drill.scaleId) ?? drill.scaleId, severity: 'secondary' },
      {
        label: this.t.instant('library.degrees_drill.advance.' + drill.advanceMode),
        severity: 'info',
      },
      {
        label: `${drill.sequenceLength} ${this.t.instant('library.degrees_drill.sequence_length_label')}`,
        severity: 'secondary',
      },
      {
        label: `${drill.selectedDegrees.length} ${this.t.instant('library.degrees_drill.degrees_count_label')}`,
        severity: 'secondary',
      },
    ]
  }

  drillActions(drill: DegreesDrill): CardAction[] {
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

  async duplicateDrill(drill: DegreesDrill): Promise<void> {
    try {
      const copy = await this.degreesDrillService.create({
        name: `${this.t.instant('library.degrees_drill.duplicate_prefix')} ${drill.name}`,
        scaleId: drill.scaleId,
        selectedDegrees: [...drill.selectedDegrees],
        sequenceLength: drill.sequenceLength,
        advanceMode: drill.advanceMode,
        beatsPerChord: drill.beatsPerChord,
      })
      await this.loadData()
      void this.router.navigate(['/library/degrees-drills', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.degrees_drill.duplicate_error'),
      })
    }
  }

  confirmDelete(drill: DegreesDrill): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.degrees_drill.delete_confirm', { name: drill.name }),
      header: this.t.instant('action.confirm'),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          await this.degreesDrillService.delete(drill.id)
          this.loadData()
        } catch {
          this.messageService.add({
            severity: 'error',
            detail: this.t.instant('library.degrees_drill.delete_error'),
          })
        }
      },
    })
  }
}
