import { Component, OnInit, inject, signal, computed } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Tag } from 'primeng/tag'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ScaleService } from '../../application/scale.service'
import { ScaleTypeService } from '../../application/scale-type.service'
import type { Scale, ScaleTypeWithCount } from '../../domain/scale'
import { CHROMATIC_ROOTS, type ChromaticRoot } from '../../domain/scale'

@Component({
  selector: 'app-library-scales-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    InputText,
    Message,
    Skeleton,
    Tag,
    Toast,
    ConfirmDialog,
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
      .scale-row {
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
      }
      .scale-row__name {
        flex: 1;
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }
      .scale-row__meta {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .scale-row__actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }
      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .scale-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 12px;
      }
      .scale-grid-card {
        display: flex;
        flex-direction: column;
        padding: 16px 16px 8px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius, 6px);
        background: var(--surface-card);
        transition: border-color 0.15s;
        min-height: 100px;
      }
      .scale-grid-card:hover {
        border-color: var(--primary-color);
      }
      .scale-grid-card__name {
        font-size: 1rem;
        font-weight: 700;
        color: var(--primary-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .scale-grid-card__meta {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        margin-top: 4px;
      }
      .scale-grid-card__actions {
        display: flex;
        gap: 2px;
        margin-top: auto;
        padding-top: 8px;
        border-top: 1px solid var(--surface-border);
        opacity: 0;
        transition: opacity 0.15s;
      }
      .scale-grid-card:hover .scale-grid-card__actions {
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
        .scale-row__meta {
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
          <button class="clear-btn" [class.active]="hasFilters()" (click)="clearFilters()">
            {{ 'library.scale.clear_filters' | translate }}
          </button>
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'library.scale.filter_root' | translate }}</span>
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
        </div>

        <div class="filter-section">
          <span class="filter-section-title">{{ 'library.scale.filter_type' | translate }}</span>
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
        </div>
      </aside>

      <!-- Main area -->
      <div class="main-area">
        <div class="page-header">
          <div class="header-text">
            <h1 class="page-title">{{ 'library.scale.title' | translate }}</h1>
            <p class="page-subtitle">{{ 'library.scale.subtitle' | translate }}</p>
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
              [label]="'library.scale.new' | translate"
              (onClick)="router.navigate(['/library/scales/new'])"
            />
          </div>
        </div>

        <div class="search-bar">
          <input
            pInputText
            class="search-input"
            [placeholder]="'library.scale.search_placeholder' | translate"
            [(ngModel)]="searchQuery"
            (input)="load()"
          />
        </div>

        @if (loading()) {
          @for (_ of [1, 2, 3, 4, 5]; track $index) {
            <p-skeleton height="44px" styleClass="w-full" />
          }
        } @else if (scales().length === 0) {
          <p-message
            severity="info"
            [text]="
              hasFilters()
                ? ('library.scale.empty_filtered' | translate)
                : ('library.scale.empty' | translate)
            "
          />
        } @else if (viewMode() === 'list') {
          <div class="scale-list">
            @for (scale of scales(); track scale.id) {
              <div class="scale-row">
                <span class="scale-row__name">{{ scale.name }}</span>
                <div class="scale-row__meta">
                  <p-tag [value]="scale.root" severity="secondary" />
                  <p-tag [value]="scale.scaleType.name" severity="secondary" />
                  <span
                    >{{ scale.fingerings.length }}
                    {{ 'library.scale.fingerings_count' | translate }}</span
                  >
                </div>
                <div class="scale-row__actions">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="router.navigate(['/library/scales', scale.id])"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="router.navigate(['/library/scales', scale.id, 'edit'])"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(scale)"
                  />
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="scale-grid">
            @for (scale of scales(); track scale.id) {
              <div class="scale-grid-card">
                <span class="scale-grid-card__name">{{ scale.name }}</span>
                <span class="scale-grid-card__meta">{{ scale.scaleType.name }}</span>
                <span class="scale-grid-card__meta">
                  {{ scale.fingerings.length }}
                  {{ 'library.scale.fingerings_count' | translate }}
                </span>
                <div class="scale-grid-card__actions" (click)="$event.stopPropagation()">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-eye"
                    [ariaLabel]="'action.view' | translate"
                    (onClick)="router.navigate(['/library/scales', scale.id])"
                  />
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="router.navigate(['/library/scales', scale.id, 'edit'])"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(scale)"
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

  confirmDelete(scale: Scale): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.scale.delete_confirm', { name: scale.name }),
      accept: async () => {
        try {
          const result = await this.service.delete(scale.id)
          if (result.affectedExercises > 0) {
            this.messageService.add({
              severity: 'warn',
              summary: this.t.instant('library.scale.deleted'),
              detail: this.t.instant('library.scale.delete_affected', {
                count: result.affectedExercises,
              }),
              life: 6000,
            })
          }
          await this.load()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.scale.delete_error'),
          })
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
