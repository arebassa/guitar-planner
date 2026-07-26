import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { MessageService, ConfirmationService } from 'primeng/api'
import { LibraryIndexShellComponent } from '../shared/library-index-shell.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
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
    Tag,
    Toast,
    ConfirmDialog,
    LibraryIndexShellComponent,
    FilterSectionComponent,
  ],
  providers: [MessageService, ConfirmationService],
  styles: [
    `
      .drill-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .drill-row {
        border: 1px solid var(--surface-border);
        border-radius: var(--radius, 6px);
        background: var(--surface-card);
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
        transition: border-color 0.15s;
      }
      .drill-row:hover {
        border-color: var(--surface-hover);
      }
      .drill-row__info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .drill-row__name {
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
      }
      .drill-row__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      .drill-row__actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }
      .drill-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 12px;
      }
      .drill-grid-card {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-height: 120px;
        padding: 16px 16px 8px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius, 6px);
        background: var(--surface-card);
      }
      .drill-grid-card__name {
        font-size: 1rem;
        font-weight: 700;
        color: var(--primary-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .drill-grid-card__meta {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
      }
      .drill-grid-card__actions {
        display: flex;
        gap: 2px;
        margin-top: auto;
        padding-top: 8px;
        border-top: 1px solid var(--surface-border);
      }
      @media (max-width: 767px) {
        .drill-row__tags {
          display: none;
        }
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
              <div class="drill-row">
                <div class="drill-row__info">
                  <span class="drill-row__name">{{ drill.name }}</span>
                  <div class="drill-row__tags">
                    <p-tag
                      [value]="scaleNameById().get(drill.scaleId) ?? drill.scaleId"
                      severity="secondary"
                    />
                    <p-tag
                      [value]="'library.degrees_drill.advance.' + drill.advanceMode | translate"
                      severity="info"
                    />
                    <p-tag
                      [value]="
                        drill.sequenceLength +
                        ' ' +
                        ('library.degrees_drill.sequence_length_label' | translate)
                      "
                      severity="secondary"
                    />
                    <p-tag
                      [value]="
                        drill.selectedDegrees.length +
                        ' ' +
                        ('library.degrees_drill.degrees_count_label' | translate)
                      "
                      severity="secondary"
                    />
                  </div>
                </div>
                <div class="drill-row__actions">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="viewDrill(drill)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="editDrill(drill)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="duplicateDrill(drill)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(drill)"
                  />
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="drill-grid">
            @for (drill of filteredDrills(); track drill.id) {
              <div class="drill-grid-card">
                <span class="drill-grid-card__name">{{ drill.name }}</span>
                <span class="drill-grid-card__meta">{{
                  scaleNameById().get(drill.scaleId) ?? drill.scaleId
                }}</span>
                <span class="drill-grid-card__meta">
                  {{ 'library.degrees_drill.advance.' + drill.advanceMode | translate }}
                </span>
                <span class="drill-grid-card__meta">
                  {{ drill.sequenceLength }}
                  {{ 'library.degrees_drill.sequence_length_label' | translate }}
                </span>
                <div class="drill-grid-card__actions">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="viewDrill(drill)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="editDrill(drill)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="duplicateDrill(drill)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(drill)"
                  />
                </div>
              </div>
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
