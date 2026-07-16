import { Component, OnInit, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tag } from 'primeng/tag'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { MessageService, ConfirmationService } from 'primeng/api'
import { LibraryIndexShellComponent } from '../shared/library-index-shell.component'
import { SpiderwalkDrillService } from '../../application/spiderwalk-drill.service'
import {
  fretRangeOf,
  distinctStringCountOf,
  type SpiderwalkDrill,
  type ExecutionTechnique,
} from '../../domain/spiderwalk-drill'

type FretBucket = 'low' | 'mid' | 'high'
type StringBucket = '12' | '34' | '56'

const FRET_BUCKET_RANGES: Record<FretBucket, [number, number]> = {
  low: [1, 5],
  mid: [6, 12],
  high: [13, 22],
}

const STRING_BUCKET_RANGES: Record<StringBucket, [number, number]> = {
  '12': [1, 2],
  '34': [3, 4],
  '56': [5, 6],
}

@Component({
  selector: 'app-library-spiderwalk-drills-page',
  standalone: true,
  imports: [TranslatePipe, Button, Tag, Toast, ConfirmDialog, LibraryIndexShellComponent],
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
      titleKey="library.spiderwalk_drill.title"
      subtitleKey="library.spiderwalk_drill.subtitle"
      clearFiltersKey="library.spiderwalk_drill.filter.clear"
      searchPlaceholderKey="library.spiderwalk_drill.search_placeholder"
      emptyKey="library.spiderwalk_drill.empty"
      emptyFilteredKey="library.spiderwalk_drill.empty_filtered"
      newLabelKey="library.spiderwalk_drill.new"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="filteredDrills().length > 0"
      [hasActiveFilters]="hasActiveFilters()"
      [searchQuery]="searchQuery()"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="searchQuery.set($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/spiderwalk-drills/new'])"
    >
      <ng-container filters>
        <div class="filter-section">
          <span class="filter-section-title">{{
            'library.spiderwalk_drill.filter.technique' | translate
          }}</span>
          <div class="quality-chips">
            @for (technique of techniqueFilters; track technique) {
              <button
                class="quality-chip"
                type="button"
                [class.quality-chip--active]="selectedTechniques().has(technique)"
                (click)="toggleTechnique(technique)"
              >
                {{ 'library.spiderwalk_drill.technique.' + technique | translate }}
              </button>
            }
          </div>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{
            'library.spiderwalk_drill.filter.fret_range' | translate
          }}</span>
          <div class="quality-chips">
            @for (bucket of fretBucketFilters; track bucket) {
              <button
                class="quality-chip"
                type="button"
                [class.quality-chip--active]="selectedFretBuckets().has(bucket)"
                (click)="toggleFretBucket(bucket)"
              >
                {{ 'library.spiderwalk_drill.filter.fret_bucket.' + bucket | translate }}
              </button>
            }
          </div>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{
            'library.spiderwalk_drill.filter.string_count' | translate
          }}</span>
          <div class="quality-chips">
            @for (bucket of stringBucketFilters; track bucket) {
              <button
                class="quality-chip"
                type="button"
                [class.quality-chip--active]="selectedStringBuckets().has(bucket)"
                (click)="toggleStringBucket(bucket)"
              >
                {{ 'library.spiderwalk_drill.filter.string_bucket.' + bucket | translate }}
              </button>
            }
          </div>
        </div>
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
                      [value]="
                        'library.spiderwalk_drill.technique.' + drill.defaultTechnique | translate
                      "
                      severity="secondary"
                    />
                    <p-tag [value]="fretRangeLabel(drill)" severity="secondary" />
                    <p-tag [value]="stringCountLabel(drill)" severity="secondary" />
                    <p-tag [value]="stepCountLabel(drill)" severity="secondary" />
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
                  'library.spiderwalk_drill.technique.' + drill.defaultTechnique | translate
                }}</span>
                <span class="drill-grid-card__meta">{{ fretRangeLabel(drill) }}</span>
                <span class="drill-grid-card__meta">{{ stepCountLabel(drill) }}</span>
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
export class LibrarySpiderwalkDrillsPageComponent implements OnInit {
  readonly allDrills = signal<SpiderwalkDrill[]>([])
  readonly loading = signal(false)
  readonly searchQuery = signal('')
  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly selectedTechniques = signal<Set<ExecutionTechnique>>(new Set())
  readonly selectedFretBuckets = signal<Set<FretBucket>>(new Set())
  readonly selectedStringBuckets = signal<Set<StringBucket>>(new Set())

  readonly techniqueFilters: ExecutionTechnique[] = [
    'hammer_on',
    'pull_off',
    'alternate_picking',
    'free_picking',
  ]
  readonly fretBucketFilters: FretBucket[] = ['low', 'mid', 'high']
  readonly stringBucketFilters: StringBucket[] = ['12', '34', '56']

  readonly filteredDrills = computed<SpiderwalkDrill[]>(() => {
    let result = this.allDrills()

    const q = this.searchQuery().trim().toLowerCase()
    if (q) result = result.filter((d) => d.name.toLowerCase().includes(q))

    if (this.selectedTechniques().size > 0)
      result = result.filter((d) => this.selectedTechniques().has(d.defaultTechnique))

    if (this.selectedFretBuckets().size > 0) {
      result = result.filter((d) => {
        const [dMin, dMax] = fretRangeOf(d)
        return [...this.selectedFretBuckets()].some(
          (b) => dMin <= FRET_BUCKET_RANGES[b][1] && dMax >= FRET_BUCKET_RANGES[b][0],
        )
      })
    }

    if (this.selectedStringBuckets().size > 0) {
      result = result.filter((d) => {
        const count = distinctStringCountOf(d)
        return [...this.selectedStringBuckets()].some(
          (b) => count >= STRING_BUCKET_RANGES[b][0] && count <= STRING_BUCKET_RANGES[b][1],
        )
      })
    }

    return result
  })

  readonly hasActiveFilters = computed<boolean>(
    () =>
      this.searchQuery().trim().length > 0 ||
      this.selectedTechniques().size > 0 ||
      this.selectedFretBuckets().size > 0 ||
      this.selectedStringBuckets().size > 0,
  )

  private readonly spiderwalkDrillService = inject(SpiderwalkDrillService)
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
      this.allDrills.set(await this.spiderwalkDrillService.getAll())
    } catch {
      this.messageService.add({
        severity: 'error',
        detail: this.t.instant('library.spiderwalk_drill.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  fretRangeLabel(drill: SpiderwalkDrill): string {
    const [min, max] = fretRangeOf(drill)
    return `${min}–${max}`
  }

  stringCountLabel(drill: SpiderwalkDrill): string {
    return `${distinctStringCountOf(drill)} ${this.t.instant('library.spiderwalk_drill.strings_label')}`
  }

  stepCountLabel(drill: SpiderwalkDrill): string {
    return `${drill.steps.length} ${this.t.instant('library.spiderwalk_drill.steps_label')}`
  }

  toggleTechnique(technique: ExecutionTechnique): void {
    const next = new Set(this.selectedTechniques())
    if (next.has(technique)) next.delete(technique)
    else next.add(technique)
    this.selectedTechniques.set(next)
  }

  toggleFretBucket(bucket: FretBucket): void {
    const next = new Set(this.selectedFretBuckets())
    if (next.has(bucket)) next.delete(bucket)
    else next.add(bucket)
    this.selectedFretBuckets.set(next)
  }

  toggleStringBucket(bucket: StringBucket): void {
    const next = new Set(this.selectedStringBuckets())
    if (next.has(bucket)) next.delete(bucket)
    else next.add(bucket)
    this.selectedStringBuckets.set(next)
  }

  clearFilters(): void {
    this.searchQuery.set('')
    this.selectedTechniques.set(new Set())
    this.selectedFretBuckets.set(new Set())
    this.selectedStringBuckets.set(new Set())
  }

  editDrill(drill: SpiderwalkDrill): void {
    this.router.navigate(['/library/spiderwalk-drills', drill.id, 'edit'])
  }

  viewDrill(drill: SpiderwalkDrill): void {
    this.router.navigate(['/library/spiderwalk-drills', drill.id])
  }

  async duplicateDrill(drill: SpiderwalkDrill): Promise<void> {
    try {
      const copy = await this.spiderwalkDrillService.create({
        name: `${this.t.instant('library.spiderwalk_drill.duplicate_prefix')} ${drill.name}`,
        defaultTechnique: drill.defaultTechnique,
        steps: drill.steps.map((s) => ({ ...s })),
      })
      await this.loadData()
      void this.router.navigate(['/library/spiderwalk-drills', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.spiderwalk_drill.duplicate_error'),
      })
    }
  }

  confirmDelete(drill: SpiderwalkDrill): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.spiderwalk_drill.delete_confirm', { name: drill.name }),
      header: this.t.instant('action.confirm'),
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        try {
          await this.spiderwalkDrillService.delete(drill.id)
          this.loadData()
        } catch {
          this.messageService.add({
            severity: 'error',
            detail: this.t.instant('library.spiderwalk_drill.delete_error'),
          })
        }
      },
    })
  }
}
