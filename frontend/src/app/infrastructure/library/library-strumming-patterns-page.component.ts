import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Tag } from 'primeng/tag'
import { ConfirmationService, MessageService } from 'primeng/api'
import { StrummingPatternService } from '../../application/strumming-pattern.service'
import type { StrummingPattern } from '../../domain/strumming-pattern'

@Component({
  selector: 'app-library-strumming-patterns-page',
  standalone: true,
  imports: [TranslatePipe, Button, InputText, Message, Skeleton, Toast, ConfirmDialog, Tag],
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

      .filter-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }

      .filter-chip {
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        background: var(--surface-ground);
        color: var(--text-color);
        font-size: var(--text-sm);
        font-weight: 500;
        font-family: inherit;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s,
          color 0.15s;
      }

      .filter-chip:hover:not(.filter-chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }

      .filter-chip--active {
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

      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .card-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .pattern-card {
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        overflow: hidden;
      }

      .pattern-card__row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
      }

      .pattern-card__name {
        flex: 1;
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }

      .pattern-card__meta {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }

      .pattern-card__actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }

      .pattern-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 12px;
      }

      .pattern-grid-card {
        display: flex;
        flex-direction: column;
        padding: 16px 16px 8px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        cursor: default;
        transition: border-color 0.15s;
        min-height: 110px;
      }

      .pattern-grid-card:hover {
        border-color: var(--primary-color);
      }

      .pattern-grid-card__name {
        font-size: 1rem;
        font-weight: 700;
        color: var(--primary-color);
        line-height: 1.2;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .pattern-grid-card__meta {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        margin-top: 4px;
      }

      .pattern-grid-card__actions {
        display: flex;
        gap: 2px;
        margin-top: auto;
        padding-top: 8px;
        border-top: 1px solid var(--surface-border);
        opacity: 0;
        transition: opacity 0.15s;
      }

      .pattern-grid-card:hover .pattern-grid-card__actions {
        opacity: 1;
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

        .pattern-card__meta {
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
      <aside class="filter-panel">
        <div class="filter-section">
          <button class="clear-btn" [class.active]="hasActiveFilters()" (click)="clearFilters()">
            {{ 'library.strumming_pattern.filter.clear' | translate }}
          </button>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{
            'library.strumming_pattern.filter.time_signature' | translate
          }}</span>
          <div class="filter-chips">
            @for (ts of timeSignatures; track ts) {
              <button
                type="button"
                class="filter-chip"
                [class.filter-chip--active]="selectedTimeSignatures().has(ts)"
                (click)="onTimeSignatureToggle(ts)"
              >
                {{ ts }}
              </button>
            }
          </div>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{
            'library.strumming_pattern.filter.subdivision' | translate
          }}</span>
          <div class="filter-chips">
            @for (sub of subdivisions; track sub.value) {
              <button
                type="button"
                class="filter-chip"
                [class.filter-chip--active]="selectedSubdivisions().has(sub.value)"
                (click)="onSubdivisionToggle(sub.value)"
              >
                {{ sub.labelKey | translate }}
              </button>
            }
          </div>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{
            'library.strumming_pattern.filter.bars' | translate
          }}</span>
          <div class="filter-chips">
            @for (b of barsValues; track b) {
              <button
                type="button"
                class="filter-chip"
                [class.filter-chip--active]="selectedBars().has(b)"
                (click)="onBarsToggle(b)"
              >
                {{ b }}
              </button>
            }
          </div>
        </div>
      </aside>

      <div class="main-area">
        <div class="page-header">
          <div class="header-text">
            <h1 class="page-title">{{ 'library.strumming_pattern.title' | translate }}</h1>
            <p class="page-subtitle">{{ 'library.strumming_pattern.subtitle' | translate }}</p>
          </div>
          <div class="header-actions">
            @if (viewMode() === 'list') {
              <p-button
                [text]="true"
                severity="secondary"
                icon="pi pi-th-large"
                [ariaLabel]="'library.view_grid' | translate"
                (onClick)="viewMode.set('grid')"
              />
            } @else {
              <p-button
                [text]="true"
                severity="secondary"
                icon="pi pi-list"
                [ariaLabel]="'library.view_list' | translate"
                (onClick)="viewMode.set('list')"
              />
            }
            <p-button
              icon="pi pi-plus"
              [label]="'library.strumming_pattern.new' | translate"
              (onClick)="router.navigate(['/library/strumming-patterns/new'])"
            />
          </div>
        </div>

        <div class="search-bar">
          <input
            pInputText
            class="search-input"
            [placeholder]="'library.strumming_pattern.search_placeholder' | translate"
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
          />
        </div>

        @if (loading()) {
          <div class="skeleton-list">
            <p-skeleton height="48px" styleClass="w-full" />
            <p-skeleton height="48px" styleClass="w-full" />
            <p-skeleton height="48px" styleClass="w-full" />
          </div>
        } @else if (filteredPatterns().length === 0) {
          @if (hasActiveFilters() || searchQuery()) {
            <p-message
              severity="info"
              [text]="'library.strumming_pattern.empty_filtered' | translate"
            />
          } @else {
            <p-message severity="info" [text]="'library.strumming_pattern.empty' | translate" />
          }
        } @else if (viewMode() === 'list') {
          <div class="card-list">
            @for (pattern of filteredPatterns(); track pattern.id) {
              <div class="pattern-card">
                <div class="pattern-card__row">
                  <span class="pattern-card__name">{{ pattern.name }}</span>
                  <div class="pattern-card__meta">
                    <p-tag [value]="pattern.timeSignature" severity="secondary" />
                    <span>{{
                      'library.strumming_pattern.subdivision.' + pattern.subdivision | translate
                    }}</span>
                    <span
                      >{{ pattern.bars }}
                      {{ 'library.strumming_pattern.col.bars' | translate }}</span
                    >
                  </div>
                  <div class="pattern-card__actions" (click)="$event.stopPropagation()">
                    <p-button
                      [text]="true"
                      icon="pi pi-eye"
                      [ariaLabel]="'action.view' | translate"
                      (onClick)="router.navigate(['/library/strumming-patterns', pattern.id])"
                    />
                    <p-button
                      [text]="true"
                      icon="pi pi-pencil"
                      [ariaLabel]="'action.edit' | translate"
                      (onClick)="
                        router.navigate(['/library/strumming-patterns', pattern.id, 'edit'])
                      "
                    />
                    <p-button
                      [text]="true"
                      icon="pi pi-copy"
                      [ariaLabel]="'action.duplicate' | translate"
                      (onClick)="onDuplicate(pattern)"
                    />
                    <p-button
                      [text]="true"
                      severity="danger"
                      icon="pi pi-trash"
                      [ariaLabel]="'action.delete' | translate"
                      (onClick)="confirmDelete(pattern)"
                    />
                  </div>
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="pattern-grid">
            @for (pattern of filteredPatterns(); track pattern.id) {
              <div class="pattern-grid-card">
                <span class="pattern-grid-card__name">{{ pattern.name }}</span>
                <span class="pattern-grid-card__meta">
                  {{ pattern.timeSignature }} · {{ pattern.bars }}
                  {{ 'library.strumming_pattern.col.bars' | translate }}
                </span>
                <div class="pattern-grid-card__actions" (click)="$event.stopPropagation()">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="router.navigate(['/library/strumming-patterns', pattern.id])"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="router.navigate(['/library/strumming-patterns', pattern.id, 'edit'])"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-copy"
                    [ariaLabel]="'action.duplicate' | translate"
                    (onClick)="onDuplicate(pattern)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(pattern)"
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
export class LibraryStrummingPatternsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly strummingPatternService = inject(StrummingPatternService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly allPatterns = signal<StrummingPattern[]>([])
  readonly loading = signal(true)
  readonly selectedTimeSignatures = signal<Set<string>>(new Set())
  readonly selectedSubdivisions = signal<Set<string>>(new Set())
  readonly selectedBars = signal<Set<number>>(new Set())
  readonly searchQuery = signal('')

  readonly timeSignatures = ['4/4', '3/4', '2/4', '6/8']
  readonly subdivisions = [
    { value: 'eighth', labelKey: 'library.strumming_pattern.subdivision.eighth' },
    { value: 'sixteenth', labelKey: 'library.strumming_pattern.subdivision.sixteenth' },
  ]
  readonly barsValues = [1, 2, 3, 4, 5, 6, 7, 8]

  readonly filteredPatterns = computed<StrummingPattern[]>(() => {
    const q = this.searchQuery().trim().toLowerCase()
    const ts = this.selectedTimeSignatures()
    const subs = this.selectedSubdivisions()
    const bars = this.selectedBars()

    return this.allPatterns().filter((p) => {
      if (ts.size > 0 && !ts.has(p.timeSignature)) return false
      if (subs.size > 0 && !subs.has(p.subdivision)) return false
      if (bars.size > 0 && !bars.has(p.bars)) return false
      if (q && !p.name.toLowerCase().includes(q)) return false
      return true
    })
  })

  readonly hasActiveFilters = computed(
    () =>
      this.selectedTimeSignatures().size > 0 ||
      this.selectedSubdivisions().size > 0 ||
      this.selectedBars().size > 0,
  )

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  onTimeSignatureToggle(ts: string): void {
    const next = new Set(this.selectedTimeSignatures())
    if (next.has(ts)) next.delete(ts)
    else next.add(ts)
    this.selectedTimeSignatures.set(next)
  }

  onSubdivisionToggle(s: string): void {
    const next = new Set(this.selectedSubdivisions())
    if (next.has(s)) next.delete(s)
    else next.add(s)
    this.selectedSubdivisions.set(next)
  }

  onBarsToggle(b: number): void {
    const next = new Set(this.selectedBars())
    if (next.has(b)) next.delete(b)
    else next.add(b)
    this.selectedBars.set(next)
  }

  clearFilters(): void {
    this.selectedTimeSignatures.set(new Set())
    this.selectedSubdivisions.set(new Set())
    this.selectedBars.set(new Set())
    this.searchQuery.set('')
  }

  async onDuplicate(pattern: StrummingPattern): Promise<void> {
    try {
      const copy = await this.strummingPatternService.create({
        name: `${this.t.instant('library.strumming_pattern.duplicate_prefix')} ${pattern.name}`,
        timeSignature: pattern.timeSignature,
        subdivision: pattern.subdivision,
        bars: pattern.bars,
        generationMode: pattern.generationMode,
        pattern: pattern.pattern,
        randomConstraints: pattern.randomConstraints,
      })
      await this.load()
      void this.router.navigate(['/library/strumming-patterns', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.strumming_pattern.duplicate_error'),
      })
    }
  }

  confirmDelete(pattern: StrummingPattern): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.strumming_pattern.delete_confirm', { name: pattern.name }),
      accept: async () => {
        try {
          await this.strummingPatternService.delete(pattern.id)
          await this.load()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.strumming_pattern.delete_error'),
          })
        }
      },
    })
  }

  readonly patterns = this.allPatterns

  private async load(): Promise<void> {
    this.loading.set(true)
    try {
      this.allPatterns.set(await this.strummingPatternService.getAll())
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.strumming_pattern.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
