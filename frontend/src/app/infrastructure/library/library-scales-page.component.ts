import { Component, OnInit, inject, signal, computed } from '@angular/core'
import { Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { TranslateService } from '@ngx-translate/core'
import { Skeleton } from 'primeng/skeleton'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { IndexShellComponent } from '../shared/index-shell.component'
import { FilterSectionComponent } from '../shared/filter-section.component'
import { GridCardComponent } from '../shared/grid-card.component'
import { RowCardComponent } from '../shared/row-card.component'
import type { CardAction, MetaChip } from '../shared/card.model'
import { ScaleService } from '../../application/scale.service'
import { ScaleTypeService } from '../../application/scale-type.service'
import type { Scale, ScaleTypeWithCount } from '../../domain/scale'
import { CHROMATIC_ROOTS, type ChromaticRoot } from '../../domain/scale'

@Component({
  selector: 'app-library-scales-page',
  standalone: true,
  imports: [
    Skeleton,
    Toast,
    ConfirmDialog,
    IndexShellComponent,
    FilterSectionComponent,
    GridCardComponent,
    RowCardComponent,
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
      .chip-group {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .chip {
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
      .chip:hover:not(.chip--active) {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      .chip--active {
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
      .search-bar {
        display: flex;
      }
      .search-input {
        width: 100%;
      }
      .scale-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .scale-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 12px;
      }
      @media (max-width: 767px) {
        .page-layout {
          flex-direction: column;
        }
        .filter-panel {
          width: 100%;
          position: static;
          height: auto;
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

    <app-index-shell
      titleKey="library.scale.title"
      subtitleKey="library.scale.subtitle"
      searchPlaceholderKey="library.scale.search_placeholder"
      emptyKey="library.scale.empty"
      emptyFilteredKey="library.scale.empty_filtered"
      clearFiltersKey="library.scale.clear_filters"
      newLabelKey="library.scale.new"
      [viewMode]="viewMode()"
      [loading]="loading()"
      [hasItems]="scales().length > 0"
      [hasActiveFilters]="hasFilters()"
      [searchQuery]="searchQuery"
      skeletonHeight="44px"
      (viewModeChange)="viewMode.set($event)"
      (searchQueryChange)="onSearch($event)"
      (clearFilters)="clearFilters()"
      (create)="router.navigate(['/library/scales/new'])"
    >
      <div filters>
        <app-filter-section
          storageNamespace="library.scales"
          sectionKey="root"
          labelKey="library.scale.filter_root"
          [summary]="selectedRoots().size || null"
        >
          <div class="chip-group">
            @for (root of allRoots; track root) {
              <button
                type="button"
                class="chip"
                [class.chip--active]="selectedRoots().has(root)"
                (click)="toggleRoot(root)"
              >
                {{ root }}
              </button>
            }
          </div>
        </app-filter-section>

        <app-filter-section
          storageNamespace="library.scales"
          sectionKey="type"
          labelKey="library.scale.filter_type"
          [summary]="selectedTypeIds().size || null"
        >
          @if (typesLoading()) {
            <p-skeleton height="80px" styleClass="w-full" />
          } @else {
            <div class="chip-group">
              @for (st of scaleTypes(); track st.id) {
                <button
                  type="button"
                  class="chip"
                  [class.chip--active]="selectedTypeIds().has(st.id)"
                  (click)="toggleType(st.id)"
                >
                  {{ st.name }}
                </button>
              }
            </div>
          }
        </app-filter-section>
      </div>

      <ng-container index-content>
        @if (viewMode() === 'list') {
          <div class="scale-list">
            @for (scale of scales(); track scale.id) {
              <app-row-card
                [title]="scale.name"
                [metaChips]="scaleMetaChips(scale)"
                [actions]="scaleActions(scale)"
                (rowClick)="router.navigate(['/library/scales', scale.id])"
              />
            }
          </div>
        } @else {
          <div class="scale-grid">
            @for (scale of scales(); track scale.id) {
              <app-grid-card
                [title]="scale.name"
                [metaChips]="scaleGridMetaChips(scale)"
                [actions]="scaleActions(scale)"
                (cardClick)="router.navigate(['/library/scales', scale.id])"
              />
            }
          </div>
        }
      </ng-container>
    </app-index-shell>
  `,
})
export class LibraryScalesPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly service = inject(ScaleService)
  private readonly scaleTypeService = inject(ScaleTypeService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly scales = signal<Scale[]>([])
  readonly scaleTypes = signal<ScaleTypeWithCount[]>([])
  readonly loading = signal(false)
  readonly typesLoading = signal(false)
  readonly selectedRoots = signal<Set<ChromaticRoot>>(new Set())
  readonly selectedTypeIds = signal<Set<string>>(new Set())
  searchQuery = ''

  readonly allRoots = CHROMATIC_ROOTS

  readonly hasFilters = computed(
    () =>
      this.selectedRoots().size > 0 ||
      this.selectedTypeIds().size > 0 ||
      this.searchQuery.length > 0,
  )

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadTypes(), this.load()])
  }

  toggleRoot(root: ChromaticRoot): void {
    this.selectedRoots.update((s) => {
      const next = new Set(s)
      next.has(root) ? next.delete(root) : next.add(root)
      return next
    })
    void this.load()
  }

  toggleType(id: string): void {
    this.selectedTypeIds.update((s) => {
      const next = new Set(s)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
    void this.load()
  }

  clearFilters(): void {
    this.selectedRoots.set(new Set())
    this.selectedTypeIds.set(new Set())
    this.searchQuery = ''
    void this.load()
  }

  onSearch(value: string): void {
    this.searchQuery = value
    void this.load()
  }

  scaleMetaChips(scale: Scale): MetaChip[] {
    return [
      { label: scale.root, severity: 'secondary' },
      { label: scale.scaleType.name, severity: 'secondary' },
      {
        label: `${scale.fingerings.length} ${this.t.instant('library.scale.fingerings_count')}`,
      },
    ]
  }

  scaleGridMetaChips(scale: Scale): MetaChip[] {
    return [
      { label: scale.scaleType.name, severity: 'secondary' },
      {
        label: `${scale.fingerings.length} ${this.t.instant('library.scale.fingerings_count')}`,
      },
    ]
  }

  scaleActions(scale: Scale): CardAction[] {
    return [
      {
        icon: 'pi pi-eye',
        ariaLabel: this.t.instant('action.view'),
        onClick: () => void this.router.navigate(['/library/scales', scale.id]),
      },
      {
        icon: 'pi pi-pencil',
        ariaLabel: this.t.instant('action.edit'),
        onClick: () => void this.router.navigate(['/library/scales', scale.id, 'edit']),
      },
      {
        icon: 'pi pi-copy',
        ariaLabel: this.t.instant('action.duplicate'),
        onClick: () => void this.duplicateScale(scale),
      },
      {
        icon: 'pi pi-trash',
        ariaLabel: this.t.instant('action.delete'),
        severity: 'danger',
        onClick: () => this.confirmDelete(scale),
      },
    ]
  }

  async duplicateScale(scale: Scale): Promise<void> {
    try {
      // Scale has a (root, scaleTypeId) unique constraint and no independent
      // name — an exact duplicate is impossible, so land on the next root of
      // the same type that isn't already taken.
      const existing = await this.service.getAll({ scaleTypeId: [scale.scaleTypeId] })
      const usedRoots = new Set(existing.map((s) => s.root))
      const nextRoot = CHROMATIC_ROOTS.find((r) => !usedRoots.has(r))
      if (!nextRoot) {
        this.messageService.add({
          severity: 'error',
          summary: this.t.instant('common.error'),
          detail: this.t.instant('library.scale.duplicate_no_root_available'),
        })
        return
      }
      const copy = await this.service.create({ root: nextRoot, scaleTypeId: scale.scaleTypeId })
      for (const fingering of scale.fingerings) {
        await this.service.addFingering(copy.id, {
          label: fingering.label,
          order: fingering.order,
          startFret: fingering.startFret,
          fretSpan: fingering.fretSpan,
          positions: fingering.positions.map((p) => ({ ...p })),
        })
      }
      await this.load()
      void this.router.navigate(['/library/scales', copy.id, 'edit'])
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.scale.duplicate_error'),
      })
    }
  }

  confirmDelete(scale: Scale): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.scale.delete_confirm', { name: scale.name }),
      accept: async () => {
        try {
          await this.service.delete(scale.id)
          await this.load()
        } catch (err) {
          const affectedExercises =
            err instanceof HttpErrorResponse
              ? (err.error?.affectedExercises as number | undefined)
              : undefined
          if (affectedExercises !== undefined) {
            this.messageService.add({
              severity: 'error',
              summary: this.t.instant('library.scale.delete_blocked', {
                name: scale.name,
                count: affectedExercises,
              }),
            })
          } else {
            this.messageService.add({
              severity: 'error',
              summary: this.t.instant('common.error'),
              detail: this.t.instant('library.scale.delete_error'),
            })
          }
        }
      },
    })
  }

  async load(): Promise<void> {
    this.loading.set(true)
    try {
      this.scales.set(
        await this.service.getAll({
          q: this.searchQuery || undefined,
          root: this.selectedRoots().size ? [...this.selectedRoots()] : undefined,
          scaleTypeId: this.selectedTypeIds().size ? [...this.selectedTypeIds()] : undefined,
        }),
      )
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.scale.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  private async loadTypes(): Promise<void> {
    this.typesLoading.set(true)
    try {
      this.scaleTypes.set(await this.scaleTypeService.getAll())
    } catch {
      // silently ignore — filter chips just won't appear
    } finally {
      this.typesLoading.set(false)
    }
  }
}
