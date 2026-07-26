import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { LibraryIndexShellComponent } from '../shared/library-index-shell.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { SweepDrillService } from '../../application/sweep-drill.service'
import type { SweepDrill } from '../../domain/sweep-drill'

type TimerMode = 'countdown' | 'free'
const TIMER_MODES: TimerMode[] = ['countdown', 'free']

@Component({
  selector: 'app-library-sweep-drills-page',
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
  providers: [ConfirmationService, MessageService],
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
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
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
      titleKey="library.sweep_drill.title"
      subtitleKey="library.sweep_drill.subtitle"
      clearFiltersKey="library.sweep_drill.filter.clear"
      searchPlaceholderKey="library.sweep_drill.search_placeholder"
      emptyKey="library.sweep_drill.empty"
      emptyFilteredKey="library.sweep_drill.empty_filtered"
      newLabelKey="library.sweep_drill.new"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="filteredDrills().length > 0"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="searchQuery.set($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/sweep-drills/new'])"
    >
      <ng-container filters>
        <app-filter-section
          storageNamespace="library.sweep-drills"
          sectionKey="timer-mode"
          labelKey="library.sweep_drill.filter.timer_mode"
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
                {{ 'library.sweep_drill.timer.' + mode | translate }}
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
                    <p-tag [value]="fretRangeLabel(drill)" severity="secondary" />
                    <p-tag
                      [value]="'library.sweep_drill.timer.' + drill.timer.mode | translate"
                      severity="info"
                    />
                    <p-tag [value]="stringsLabel(drill)" severity="secondary" />
                    <p-tag [value]="noteCountLabel(drill)" severity="secondary" />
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
                <span class="drill-grid-card__meta">{{ fretRangeLabel(drill) }}</span>
                <span class="drill-grid-card__meta">
                  {{ 'library.sweep_drill.timer.' + drill.timer.mode | translate }}
                </span>
                <span class="drill-grid-card__meta">{{ stringsLabel(drill) }}</span>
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
export class LibrarySweepDrillsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly sweepDrillService = inject(SweepDrillService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly timerModes = TIMER_MODES
  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly allDrills = signal<SweepDrill[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly selectedTimerModes = signal<Set<TimerMode>>(new Set())

  readonly filteredDrills = computed<SweepDrill[]>(() => {
    let result = this.allDrills()
    const q = this.searchQuery().trim().toLowerCase()
    if (q) result = result.filter((d) => d.name.toLowerCase().includes(q))
    const modes = this.selectedTimerModes()
    if (modes.size > 0) result = result.filter((d) => modes.has(d.timer.mode))
    return result
  })

  readonly hasActiveFilters = computed<boolean>(
    () => this.searchQuery().trim().length > 0 || this.selectedTimerModes().size > 0,
  )

  async ngOnInit(): Promise<void> {
    await this.loadData()
  }

  toggleTimerMode(mode: TimerMode): void {
    const next = new Set(this.selectedTimerModes())
    if (next.has(mode)) next.delete(mode)
    else next.add(mode)
    this.selectedTimerModes.set(next)
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedTimerModes.set(new Set())
  }

  fretRangeLabel(drill: SweepDrill): string {
    return `${drill.fretFrom}–${drill.fretTo}`
  }

  stringsLabel(drill: SweepDrill): string {
    return `${drill.strings.length} ${this.t.instant('library.sweep_drill.strings_label')}`
  }

  noteCountLabel(drill: SweepDrill): string {
    return drill.noteCount === null
      ? this.t.instant('library.sweep_drill.open_session')
      : `${drill.noteCount} ${this.t.instant('library.sweep_drill.notes_label')}`
  }

  editDrill(drill: SweepDrill): void {
    void this.router.navigate(['/library/sweep-drills', drill.id, 'edit'])
  }

  viewDrill(drill: SweepDrill): void {
    void this.router.navigate(['/library/sweep-drills', drill.id])
  }

  async duplicateDrill(drill: SweepDrill): Promise<void> {
    try {
      const copy = await this.sweepDrillService.create({
        name: `${this.t.instant('library.sweep_drill.duplicate_prefix')} ${drill.name}`,
        allowedNotes: [...drill.allowedNotes],
        strings: [...drill.strings],
        fretFrom: drill.fretFrom,
        fretTo: drill.fretTo,
        timer: drill.timer,
        noteCount: drill.noteCount,
      })
      await this.loadData()
      void this.router.navigate(['/library/sweep-drills', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.sweep_drill.duplicate_error'),
      })
    }
  }

  confirmDelete(drill: SweepDrill): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.sweep_drill.delete_confirm', { name: drill.name }),
      header: this.t.instant('action.confirm'),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          await this.sweepDrillService.delete(drill.id)
          await this.loadData()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.sweep_drill.delete_error'),
          })
        }
      },
    })
  }

  private async loadData(): Promise<void> {
    this.loading.set(true)
    try {
      this.allDrills.set(await this.sweepDrillService.getAll())
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.sweep_drill.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
