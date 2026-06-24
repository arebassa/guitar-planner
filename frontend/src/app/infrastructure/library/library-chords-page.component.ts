import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { InputText } from 'primeng/inputtext'
import { Checkbox } from 'primeng/checkbox'
import { Tag } from 'primeng/tag'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ChordService } from '../../application/chord.service'
import type { Chord } from '../../domain/chord'

const NATURAL_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const

const ROOT_MODIFIERS = [
  { value: '#' as const, label: '#' },
  { value: 'b' as const, label: '♭' },
] as const

const QUALITY_GROUPS = [
  {
    key: 'basic',
    labelKey: 'library.chord.filter.quality_basic',
    values: ['major', 'm', '7', 'maj7', 'm7', 'dim', 'aug', 'sus2', 'sus4'],
  },
  {
    key: 'extended',
    labelKey: 'library.chord.filter.quality_extended',
    values: ['m9', '9', '11', '13', 'add9', '6', 'm6', '7sus4'],
  },
  {
    key: 'altered',
    labelKey: 'library.chord.filter.quality_altered',
    values: ['7b5', '7#5', '7b9', '7#9', '7#11', '13b9', '13#9'],
  },
] as const

@Component({
  selector: 'app-library-chords-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    Message,
    Skeleton,
    Toast,
    ConfirmDialog,
    InputText,
    Checkbox,
    Tag,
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
        padding: 24px 20px;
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
      .filter-group-label {
        display: block;
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        font-style: italic;
        margin-bottom: 4px;
        margin-top: 8px;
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
      .quality-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-bottom: 4px;
      }
      .quality-chip {
        height: 28px;
        padding: 0 8px;
        min-width: 36px;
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
      .tag-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .tag-chip {
        height: 26px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 12px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.8rem;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .tag-chip:hover:not(.tag-chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .tag-chip--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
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
      .root-filter {
        display: flex;
        align-items: flex-start;
        gap: 8px;
      }
      .root-modifier-col {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-right: 4px;
        border-right: 1px solid var(--surface-border);
      }
      .root-notes-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 4px;
        flex: 1;
      }
      .root-btn {
        height: 28px;
        padding: 0;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: 0.8rem;
        font-weight: 700;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .root-btn:hover:not(.root-btn--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .root-btn--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
      .modifier-btn {
        width: 32px;
        height: 28px;
        padding: 0;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color-secondary);
        font-size: 0.8rem;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }
      .modifier-btn:hover:not(.modifier-btn--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .modifier-btn--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
      .main-area {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 20px;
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
        display: flex;
      }
      .search-input {
        width: 100%;
      }
      .skeleton-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .chord-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .chord-row {
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
      }
      .chord-row__name {
        flex: 1;
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }
      .chord-row__meta {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .chord-row__actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }
      .chord-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
        gap: 12px;
      }
      .chord-card {
        display: flex;
        flex-direction: column;
        padding: 16px 16px 8px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        cursor: pointer;
        transition: border-color 0.15s;
        min-height: 110px;
      }
      .chord-card:hover {
        border-color: var(--primary-color);
      }
      .chord-card__header {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
      }
      .chord-card__name {
        font-size: 1.25rem;
        font-weight: 700;
        color: var(--primary-color);
        line-height: 1.2;
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .chord-card__diff {
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        flex-shrink: 0;
        letter-spacing: 0.05em;
      }
      .chord-card__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 6px;
      }
      .chord-tag {
        font-size: 11px;
        border-radius: 10px;
        padding: 1px 8px;
        background: var(--surface-ground);
        border: 1px solid var(--surface-border);
        color: var(--text-color-secondary);
      }
      .chord-card__actions {
        display: flex;
        gap: 2px;
        margin-top: auto;
        padding-top: 8px;
        border-top: 1px solid var(--surface-border);
      }
      @media (max-width: 767px) {
        .page-layout {
          flex-direction: column;
        }
        .filter-panel {
          width: 100%;
          position: static;
          border-bottom: 1px solid var(--surface-border);
          height: auto;
        }
        .chord-row__meta {
          display: none;
        }
        .main-area {
          padding: 16px;
        }
        .page-header {
          flex-direction: column;
          gap: 12px;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="page-layout">
      <!-- Filter panel -->
      <aside class="filter-panel">
        <div class="filter-section">
          <button class="clear-btn" [class.active]="hasActiveFilters()" (click)="clearFilters()">
            {{ 'library.chord.filter.clear' | translate }}
          </button>
        </div>

        <!-- Root filter -->
        <div class="filter-section">
          <span class="filter-section-title">{{ 'library.chord.filter.root' | translate }}</span>
          <div class="root-filter">
            <div class="root-modifier-col">
              @for (mod of rootModifiers; track mod.value) {
                <button
                  type="button"
                  class="modifier-btn"
                  [class.modifier-btn--active]="selectedRootModifiers().has(mod.value)"
                  (click)="toggleRootModifier(mod.value)"
                >
                  {{ mod.label }}
                </button>
              }
            </div>
            <div class="root-notes-grid">
              @for (note of naturalNotes; track note) {
                <button
                  type="button"
                  class="root-btn"
                  [class.root-btn--active]="selectedRootNaturals().has(note)"
                  (click)="toggleRootNatural(note)"
                >
                  {{ note }}
                </button>
              }
            </div>
          </div>
        </div>

        <!-- Quality filter -->
        <div class="filter-section">
          <span class="filter-section-title">{{ 'library.chord.filter.quality' | translate }}</span>
          @for (group of qualityGroups; track group.key) {
            <span class="filter-group-label">{{ group.labelKey | translate }}</span>
            <div class="quality-chips">
              @for (q of group.values; track q) {
                <button
                  type="button"
                  class="quality-chip"
                  [class.quality-chip--active]="selectedQualities().has(q)"
                  (click)="toggleQuality(q)"
                >
                  {{ q === 'major' ? ('library.chord.quality.major' | translate) : q }}
                </button>
              }
            </div>
          }
        </div>

        <!-- Difficulty filter -->
        <div class="filter-section">
          <span class="filter-section-title">{{
            'library.chord.filter.difficulty' | translate
          }}</span>
          @for (d of [1, 2, 3, 4, 5]; track d) {
            <label class="filter-check-row" [for]="'diff-' + d">
              <p-checkbox
                [binary]="true"
                [ngModel]="selectedDifficulties().has(d)"
                (ngModelChange)="toggleDifficulty(d)"
                [inputId]="'diff-' + d"
              />
              <span>{{ stars(d) }}</span>
            </label>
          }
        </div>

        <!-- Tags filter -->
        @if (allTags().length > 0) {
          <div class="filter-section">
            <span class="filter-section-title">{{ 'library.chord.filter.tags' | translate }}</span>
            <div class="tag-chips">
              @for (tag of allTags(); track tag) {
                <button
                  type="button"
                  class="tag-chip"
                  [class.tag-chip--active]="selectedTags().has(tag)"
                  (click)="toggleTag(tag)"
                >
                  {{ tag }}
                </button>
              }
            </div>
          </div>
        }
      </aside>

      <!-- Main area -->
      <div class="main-area">
        <!-- Page header -->
        <div class="page-header">
          <div class="header-text">
            <h1 class="page-title">{{ 'library.chord.title' | translate }}</h1>
            <p class="page-subtitle">{{ 'library.chord.subtitle' | translate }}</p>
          </div>
          <div class="header-actions">
            @if (viewMode() === 'table') {
              <p-button
                [text]="true"
                severity="secondary"
                icon="pi pi-th-large"
                [ariaLabel]="'library.chord.view_grid' | translate"
                (onClick)="viewMode.set('grid')"
              />
            } @else {
              <p-button
                [text]="true"
                severity="secondary"
                icon="pi pi-list"
                [ariaLabel]="'library.chord.view_table' | translate"
                (onClick)="viewMode.set('table')"
              />
            }
            <p-button
              icon="pi pi-plus"
              [label]="'library.chord.new' | translate"
              (onClick)="router.navigate(['/library/chords/new'])"
            />
          </div>
        </div>

        <!-- Search -->
        <div class="search-bar">
          <input
            pInputText
            class="search-input"
            [placeholder]="'library.chord.search_placeholder' | translate"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
          />
        </div>

        @if (loading()) {
          @for (_ of [1, 2, 3, 4, 5]; track $index) {
            <p-skeleton height="44px" styleClass="w-full" />
          }
        } @else if (filteredChords().length === 0) {
          <p-message
            severity="info"
            [text]="
              allChords().length === 0
                ? ('library.chord.empty' | translate)
                : ('library.chord.empty_filtered' | translate)
            "
          />
        } @else if (viewMode() === 'table') {
          <!-- List mode (card rows) -->
          <div class="chord-list">
            @for (chord of filteredChords(); track chord.id) {
              <div class="chord-row">
                <span class="chord-row__name">{{ chord.name }}</span>
                <div class="chord-row__meta">
                  @if (chord.root) {
                    <p-tag [value]="chord.root" severity="secondary" />
                  }
                  @if (chord.quality && chord.quality !== 'major') {
                    <p-tag [value]="chord.quality" severity="secondary" />
                  }
                  @if (chord.difficulty) {
                    <span>{{ stars(chord.difficulty) }}</span>
                  }
                  @for (tag of chord.tags; track tag) {
                    <p-tag [value]="tag" severity="contrast" />
                  }
                </div>
                <div class="chord-row__actions">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="viewDetail(chord)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="editChord(chord)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="onDuplicate(chord)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(chord)"
                  />
                </div>
              </div>
            }
          </div>
        } @else {
          <!-- Grid mode -->
          <div class="chord-grid">
            @for (chord of filteredChords(); track chord.id) {
              <div class="chord-card" (click)="viewDetail(chord)">
                <div class="chord-card__header">
                  <span class="chord-card__name">{{ chord.name }}</span>
                  @if (chord.difficulty) {
                    <span class="chord-card__diff">{{ stars(chord.difficulty) }}</span>
                  }
                </div>
                @if (chord.tags.length > 0) {
                  <div class="chord-card__tags">
                    @for (tag of chord.tags; track tag) {
                      <span class="chord-tag">{{ tag }}</span>
                    }
                  </div>
                }
                <div class="chord-card__actions" (click)="$event.stopPropagation()">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="editChord(chord)"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="onDuplicate(chord)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(chord)"
                  />
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class LibraryChordsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly chordService = inject(ChordService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly naturalNotes = NATURAL_NOTES
  readonly rootModifiers = ROOT_MODIFIERS
  readonly qualityGroups = QUALITY_GROUPS

  readonly allChords = signal<Chord[]>([])
  readonly allTags = signal<string[]>([])
  readonly loading = signal(false)

  readonly searchQuery = signal('')
  readonly selectedRootNaturals = signal<Set<string>>(new Set())
  readonly selectedRootModifiers = signal<Set<'#' | 'b'>>(new Set())
  readonly selectedQualities = signal<Set<string>>(new Set())
  readonly selectedDifficulties = signal<Set<number>>(new Set())
  readonly selectedTags = signal<Set<string>>(new Set())
  readonly viewMode = signal<'table' | 'grid'>('table')

  readonly selectedRoots = computed<Set<string>>(() => {
    const naturals = this.selectedRootNaturals()
    if (naturals.size === 0) return new Set()
    const mods = this.selectedRootModifiers()
    const result = new Set<string>()
    for (const n of naturals) {
      result.add(n)
      if (mods.has('#')) result.add(n + '#')
      if (mods.has('b')) result.add(n + 'b')
    }
    return result
  })

  readonly hasActiveFilters = computed(
    () =>
      this.searchQuery().length > 0 ||
      this.selectedRootNaturals().size > 0 ||
      this.selectedRootModifiers().size > 0 ||
      this.selectedQualities().size > 0 ||
      this.selectedDifficulties().size > 0 ||
      this.selectedTags().size > 0,
  )

  readonly filteredChords = computed(() => {
    const query = this.searchQuery().toLowerCase()
    const roots = this.selectedRoots()
    const qualities = this.selectedQualities()
    const difficulties = this.selectedDifficulties()
    const tags = this.selectedTags()

    return this.allChords().filter((c) => {
      if (query && !c.name.toLowerCase().includes(query)) return false
      if (roots.size > 0 && (!c.root || !roots.has(c.root))) return false
      if (qualities.size > 0 && (!c.quality || !qualities.has(c.quality))) return false
      if (difficulties.size > 0 && (!c.difficulty || !difficulties.has(c.difficulty))) return false
      if (tags.size > 0 && ![...tags].every((tag) => c.tags.includes(tag))) return false
      return true
    })
  })

  async ngOnInit(): Promise<void> {
    await this.loadData()
  }

  toggleRootNatural(note: string): void {
    const s = new Set(this.selectedRootNaturals())
    s.has(note) ? s.delete(note) : s.add(note)
    this.selectedRootNaturals.set(s)
  }

  toggleRootModifier(mod: '#' | 'b'): void {
    const s = new Set(this.selectedRootModifiers())
    s.has(mod) ? s.delete(mod) : s.add(mod)
    this.selectedRootModifiers.set(s)
  }

  toggleQuality(q: string): void {
    const s = new Set(this.selectedQualities())
    s.has(q) ? s.delete(q) : s.add(q)
    this.selectedQualities.set(s)
  }

  toggleDifficulty(d: number): void {
    const s = new Set(this.selectedDifficulties())
    s.has(d) ? s.delete(d) : s.add(d)
    this.selectedDifficulties.set(s)
  }

  toggleTag(tag: string): void {
    const s = new Set(this.selectedTags())
    s.has(tag) ? s.delete(tag) : s.add(tag)
    this.selectedTags.set(s)
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedRootNaturals.set(new Set())
    this.selectedRootModifiers.set(new Set())
    this.selectedQualities.set(new Set())
    this.selectedDifficulties.set(new Set())
    this.selectedTags.set(new Set())
  }

  viewDetail(chord: Chord): void {
    void this.router.navigate(['/library/chords', chord.id])
  }

  editChord(chord: Chord): void {
    void this.router.navigate(['/library/chords', chord.id, 'edit'])
  }

  async onDuplicate(chord: Chord): Promise<void> {
    try {
      const created = await this.chordService.create({
        name: `${this.t.instant('library.chord.duplicate_prefix')} ${chord.name}`,
        root: chord.root,
        quality: chord.quality,
        difficulty: chord.difficulty,
        tags: chord.tags,
      })
      await this.loadData()
      void this.router.navigate(['/library/chords', created.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord.duplicate_error'),
      })
    }
  }

  confirmDelete(chord: Chord): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.chord.delete_confirm', { name: chord.name }),
      accept: async () => {
        try {
          await this.chordService.delete(chord.id)
          await this.loadData()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.chord.delete_error'),
          })
        }
      },
    })
  }

  stars(n: number): string {
    return '★'.repeat(n)
  }

  private async loadData(): Promise<void> {
    this.loading.set(true)
    try {
      const [chords, tags] = await Promise.all([
        this.chordService.search(''),
        this.chordService.getTags(),
      ])
      this.allChords.set(chords)
      this.allTags.set(tags)
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
