import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { LibraryIndexShellComponent } from '../shared/library-index-shell.component'
import { ChordProgressionService } from '../../application/chord-progression.service'
import { ChordService } from '../../application/chord.service'
import type { ChordProgression } from '../../domain/chord-progression'

const LENGTH_OPTIONS = ['2', '3', '4', '5+'] as const
type LengthFilter = (typeof LENGTH_OPTIONS)[number]

function lengthCategory(prog: ChordProgression): LengthFilter {
  const n = prog.chords.length
  if (n >= 5) return '5+'
  return String(n) as LengthFilter
}

@Component({
  selector: 'app-library-chord-progressions-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    Tag,
    Toast,
    ConfirmDialog,
    LibraryIndexShellComponent,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .page-layout {
        display: flex;
        min-height: calc(100vh - var(--topnav-height, 56px));
      }
      .filter-panel {
        width: 240px;
        flex-shrink: 0;
        padding: 24px 16px;
        position: sticky;
        top: var(--topnav-height, 56px);
        align-self: flex-start;
        height: calc(100vh - var(--topnav-height, 56px));
        overflow-y: auto;
      }
      .filter-section {
        margin-bottom: 20px;
      }
      .filter-section-title {
        display: block;
        font-size: var(--text-xs);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--text-color-secondary);
        margin-bottom: 8px;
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
      .length-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .quality-chip {
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.8rem;
        font-weight: 600;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .quality-chip:hover:not(.quality-chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .quality-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
      .main-area {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
      }
      .page-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }
      .header-text {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .page-title {
        font-size: var(--text-xl);
        font-weight: 700;
        color: var(--text-color);
      }
      .page-subtitle {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .search-bar {
        width: 100%;
      }
      .search-input {
        width: 100%;
      }
      .progression-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .progression-card {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
      }
      .progression-card__info {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .progression-name {
        font-weight: 600;
      }
      .progression-chords {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .progression-key {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .progression-card__actions {
        display: flex;
        gap: 4px;
        flex-shrink: 0;
      }
      .progression-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 12px;
      }
      .progression-grid-card {
        display: flex;
        flex-direction: column;
        padding: 16px 16px 8px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius, 6px);
        background: var(--surface-card);
        transition: border-color 0.15s;
        min-height: 100px;
      }
      .progression-grid-card:hover {
        border-color: var(--primary-color);
      }
      .progression-grid-card__name {
        font-size: 1rem;
        font-weight: 700;
        color: var(--primary-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .progression-grid-card__meta {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        margin-top: 4px;
      }
      .progression-grid-card__actions {
        display: flex;
        gap: 2px;
        margin-top: auto;
        padding-top: 8px;
        border-top: 1px solid var(--surface-border);
        opacity: 0;
        transition: opacity 0.15s;
      }
      .progression-grid-card:hover .progression-grid-card__actions {
        opacity: 1;
      }
      @media (max-width: 767px) {
        .page-layout {
          flex-direction: column;
        }
        .filter-panel {
          width: 100%;
          position: static;
          height: auto;
          padding: 16px;
        }
        .main-area {
          padding: 16px;
        }
        .page-header {
          flex-direction: column;
          gap: 12px;
        }
        .progression-chords {
          display: none;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <app-library-index-shell
      titleKey="library.chord_progression.title"
      subtitleKey="library.chord_progression.subtitle"
      searchPlaceholderKey="library.chord_progression.search_placeholder"
      emptyKey="library.chord_progression.empty"
      emptyFilteredKey="library.chord_progression.empty_filtered"
      clearFiltersKey="library.chord_progression.filter.clear"
      newLabelKey="library.chord_progression.new"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="filteredProgressions().length > 0"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="searchQuery.set($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/chord-progressions/new'])"
    >
      <div filters>
        <div class="filter-section">
          <span class="filter-section-title">
            {{ 'library.chord_progression.filter.length' | translate }}
          </span>
          <div class="length-chips">
            @for (opt of lengthOptions; track opt) {
              <button
                type="button"
                class="quality-chip"
                [class.quality-chip--active]="selectedLengths().has(opt)"
                (click)="toggleLength(opt)"
              >
                {{ opt }}
              </button>
            }
          </div>
        </div>
      </div>

      <ng-container index-content>
        @if (viewMode() === 'list') {
          <div class="progression-list">
            @for (prog of filteredProgressions(); track prog.id) {
              <div class="progression-card">
                <div class="progression-card__info">
                  <span class="progression-name">{{ prog.name }}</span>
                  <div class="progression-chords">
                    @for (ref of prog.chords; track ref.chordId) {
                      <p-tag [value]="chordNameById(ref.chordId)" severity="secondary" />
                    }
                  </div>
                  @if (prog.key) {
                    <span class="progression-key">{{ prog.key }}</span>
                  }
                </div>
                <div class="progression-card__actions">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="router.navigate(['/library/chord-progressions', prog.id])"
                  />
                  <p-button
                    [text]="true"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="router.navigate(['/library/chord-progressions', prog.id, 'edit'])"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="duplicateProgression(prog)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(prog)"
                  />
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="progression-grid">
            @for (prog of filteredProgressions(); track prog.id) {
              <div class="progression-grid-card">
                <span class="progression-grid-card__name">{{ prog.name }}</span>
                @if (prog.key) {
                  <span class="progression-grid-card__meta">{{ prog.key }}</span>
                }
                <span class="progression-grid-card__meta"> {{ prog.chords.length }} acordes </span>
                <div class="progression-grid-card__actions" (click)="$event.stopPropagation()">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="router.navigate(['/library/chord-progressions', prog.id])"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="router.navigate(['/library/chord-progressions', prog.id, 'edit'])"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="duplicateProgression(prog)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(prog)"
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
export class LibraryChordProgressionsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly chordProgressionService = inject(ChordProgressionService)
  private readonly chordService = inject(ChordService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly allProgressions = signal<ChordProgression[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly selectedLengths = signal<Set<LengthFilter>>(new Set())
  private readonly chordNameCache = new Map<string, string>()

  readonly lengthOptions = LENGTH_OPTIONS

  readonly filteredProgressions = computed<ChordProgression[]>(() => {
    const q = this.searchQuery().trim().toLowerCase()
    const lens = this.selectedLengths()
    return this.allProgressions().filter((p) => {
      if (q && !p.name.toLowerCase().includes(q)) return false
      if (lens.size > 0 && !lens.has(lengthCategory(p))) return false
      return true
    })
  })

  readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.selectedLengths().size > 0,
  )

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadProgressions(), this.loadChordCache()])
  }

  toggleLength(opt: LengthFilter): void {
    const next = new Set(this.selectedLengths())
    if (next.has(opt)) next.delete(opt)
    else next.add(opt)
    this.selectedLengths.set(next)
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedLengths.set(new Set())
  }

  chordNameById(id: string): string {
    return this.chordNameCache.get(id) ?? id
  }

  async duplicateProgression(prog: ChordProgression): Promise<void> {
    try {
      const copy = await this.chordProgressionService.create({
        name: `${this.t.instant('library.chord_progression.duplicate_prefix')} ${prog.name}`,
        chords: prog.chords.map((chord) => ({ ...chord })),
        key: prog.key,
      })
      await this.loadProgressions()
      void this.router.navigate(['/library/chord-progressions', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord_progression.duplicate_error'),
      })
    }
  }

  confirmDelete(prog: ChordProgression): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.chord_progression.delete_confirm', { name: prog.name }),
      accept: async () => {
        try {
          await this.chordProgressionService.delete(prog.id)
          await this.loadProgressions()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.chord_progression.delete_error'),
          })
        }
      },
    })
  }

  private async loadProgressions(): Promise<void> {
    this.loading.set(true)
    try {
      this.allProgressions.set(await this.chordProgressionService.getAll())
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord_progression.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  private async loadChordCache(): Promise<void> {
    try {
      const chords = await this.chordService.search('')
      for (const c of chords) this.chordNameCache.set(c.id, c.name)
    } catch {
      // cache is best-effort; chord IDs will show as fallback
    }
  }
}
