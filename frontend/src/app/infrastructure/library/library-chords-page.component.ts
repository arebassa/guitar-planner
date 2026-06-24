import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { IconField } from 'primeng/iconfield'
import { InputIcon } from 'primeng/inputicon'
import { InputText } from 'primeng/inputtext'
import { Checkbox } from 'primeng/checkbox'
import { Tag } from 'primeng/tag'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ChordService } from '../../application/chord.service'
import type { Chord } from '../../domain/chord'

const ROOTS = [
  'C',
  'C#',
  'Db',
  'D',
  'D#',
  'Eb',
  'E',
  'F',
  'F#',
  'Gb',
  'G',
  'G#',
  'Ab',
  'A',
  'A#',
  'Bb',
  'B',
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
    IconField,
    InputIcon,
    InputText,
    Checkbox,
    Tag,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .sticky-header {
        position: sticky;
        top: var(--topnav-height, 56px);
        z-index: 99;
        background: var(--surface-card);
        border-bottom: 1px solid var(--surface-border);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      }
      .sticky-header__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 24px;
        gap: 16px;
      }
      .sticky-header__bar h1 {
        margin: 0;
        font-size: 1.2rem;
        font-weight: 700;
        flex: 1;
      }
      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .page-layout {
        display: flex;
        gap: 24px;
        padding: 24px;
      }
      .filter-panel {
        width: 240px;
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .filter-clear-btn {
        background: none;
        border: none;
        color: var(--primary-color);
        cursor: pointer;
        font-size: 0.875rem;
        padding: 0;
        text-align: left;
        font-family: inherit;
      }
      .filter-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .filter-section__title {
        font-size: 0.8rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-color-secondary);
      }
      .filter-group {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin-bottom: 4px;
      }
      .filter-group__label {
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        font-style: italic;
      }
      .filter-checkbox {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 0.875rem;
      }
      .root-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .root-btn {
        min-width: 36px;
        height: 28px;
        padding: 0 6px;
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
      .root-btn:hover:not(.root-btn--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .root-btn--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
      }
      .main-area {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .chord-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .chord-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
        gap: 12px;
      }
      .chord-row__name {
        font-weight: 600;
        flex: 1;
        min-width: 0;
      }
      .chord-row__meta {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
        color: var(--text-color-secondary);
        font-size: 0.875rem;
      }
      .chord-row__actions {
        display: flex;
        align-items: center;
        gap: 2px;
        flex-shrink: 0;
      }
      .chord-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 12px;
      }
      .chord-card {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 12px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
      }
      .chord-card__header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
      }
      .chord-card__name {
        font-size: 1.1rem;
        font-weight: 700;
        color: var(--primary-color);
      }
      .chord-card__actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }
      .chord-card__meta {
        font-size: 0.8rem;
        color: var(--text-color-secondary);
      }
      .chord-card__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .chord-tag {
        font-size: 11px;
        border-radius: 10px;
        padding: 1px 8px;
        background: var(--surface-ground);
        border: 1px solid var(--surface-border);
        color: var(--text-color-secondary);
      }
      @media (max-width: 767px) {
        .page-layout {
          flex-direction: column;
          padding: 16px;
        }
        .filter-panel {
          width: 100%;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <h1>{{ 'library.chord.title' | translate }}</h1>
        <div class="header-actions">
          @if (viewMode() === 'table') {
            <p-button
              [text]="true"
              icon="pi pi-th-large"
              [ariaLabel]="'library.chord.view_grid' | translate"
              (onClick)="viewMode.set('grid')"
            />
          } @else {
            <p-button
              [text]="true"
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
    </div>

    <div class="page-layout">
      <!-- Filter panel -->
      <div class="filter-panel">
        <button class="filter-clear-btn" (click)="clearFilters()">
          {{ 'library.chord.filter.clear' | translate }}
        </button>

        <!-- Root filter -->
        <div class="filter-section">
          <span class="filter-section__title">{{ 'library.chord.filter.root' | translate }}</span>
          <div class="root-grid">
            @for (root of roots; track root) {
              <button
                type="button"
                class="root-btn"
                [class.root-btn--active]="selectedRoots().has(root)"
                (click)="toggleRoot(root)"
              >
                {{ root }}
              </button>
            }
          </div>
        </div>

        <!-- Quality filter -->
        <div class="filter-section">
          <span class="filter-section__title">{{
            'library.chord.filter.quality' | translate
          }}</span>
          @for (group of qualityGroups; track group.key) {
            <div class="filter-group">
              <span class="filter-group__label">{{ group.labelKey | translate }}</span>
              @for (q of group.values; track q) {
                <div class="filter-checkbox">
                  <p-checkbox
                    [binary]="true"
                    [ngModel]="selectedQualities().has(q)"
                    (ngModelChange)="toggleQuality(q)"
                    [inputId]="'q-' + q"
                  />
                  <label [for]="'q-' + q">{{
                    q === 'major' ? ('library.chord.quality.major' | translate) : q
                  }}</label>
                </div>
              }
            </div>
          }
        </div>

        <!-- Difficulty filter -->
        <div class="filter-section">
          <span class="filter-section__title">{{
            'library.chord.filter.difficulty' | translate
          }}</span>
          @for (d of [1, 2, 3, 4, 5]; track d) {
            <div class="filter-checkbox">
              <p-checkbox
                [binary]="true"
                [ngModel]="selectedDifficulties().has(d)"
                (ngModelChange)="toggleDifficulty(d)"
                [inputId]="'diff-' + d"
              />
              <label [for]="'diff-' + d">{{ stars(d) }}</label>
            </div>
          }
        </div>

        <!-- Tags filter -->
        @if (allTags().length > 0) {
          <div class="filter-section">
            <span class="filter-section__title">{{ 'library.chord.filter.tags' | translate }}</span>
            @for (tag of allTags(); track tag) {
              <div class="filter-checkbox">
                <p-checkbox
                  [binary]="true"
                  [ngModel]="selectedTags().has(tag)"
                  (ngModelChange)="toggleTag(tag)"
                  [inputId]="'tag-' + tag"
                />
                <label [for]="'tag-' + tag">{{ tag }}</label>
              </div>
            }
          </div>
        }
      </div>

      <!-- Main area -->
      <div class="main-area">
        <!-- Search -->
        <p-iconfield>
          <p-inputicon styleClass="pi pi-search" />
          <input
            pInputText
            [placeholder]="'library.chord.search_placeholder' | translate"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
          />
        </p-iconfield>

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
              <div class="chord-card">
                <div class="chord-card__header">
                  <span class="chord-card__name">{{ chord.name }}</span>
                  <div class="chord-card__actions">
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
                @if (chord.root || chord.quality) {
                  <span class="chord-card__meta">
                    {{ chord.root
                    }}{{ chord.quality && chord.quality !== 'major' ? ' ' + chord.quality : '' }}
                  </span>
                }
                @if (chord.difficulty) {
                  <p-tag severity="secondary" [value]="stars(chord.difficulty)" />
                }
                @if (chord.tags.length > 0) {
                  <div class="chord-card__tags">
                    @for (tag of chord.tags; track tag) {
                      <span class="chord-tag">{{ tag }}</span>
                    }
                  </div>
                }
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

  readonly roots = ROOTS
  readonly qualityGroups = QUALITY_GROUPS

  readonly allChords = signal<Chord[]>([])
  readonly allTags = signal<string[]>([])
  readonly loading = signal(false)

  readonly searchQuery = signal('')
  readonly selectedRoots = signal<Set<string>>(new Set())
  readonly selectedQualities = signal<Set<string>>(new Set())
  readonly selectedDifficulties = signal<Set<number>>(new Set())
  readonly selectedTags = signal<Set<string>>(new Set())
  readonly viewMode = signal<'table' | 'grid'>('table')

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

  toggleRoot(root: string): void {
    const s = new Set(this.selectedRoots())
    s.has(root) ? s.delete(root) : s.add(root)
    this.selectedRoots.set(s)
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
    this.selectedRoots.set(new Set())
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
