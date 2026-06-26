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
import type { Scale } from '../../domain/scale'
import {
  CHROMATIC_ROOTS,
  SCALE_TYPES,
  SCALE_TYPE_LABELS,
  SCALE_TYPE_FAMILIES,
  type ChromaticRoot,
  type ScaleType,
} from '../../domain/scale'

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
        min-height: 0;
      }
      .filter-panel {
        width: 220px;
        flex-shrink: 0;
        padding: 16px;
        border-right: 1px solid var(--surface-border);
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .filter-section-title {
        font-size: 0.75rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--text-color-secondary);
        margin-bottom: 6px;
      }
      .chip-group {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .chip {
        padding: 2px 10px;
        border-radius: 999px;
        font-size: 0.78rem;
        cursor: pointer;
        border: 1px solid var(--surface-border);
        background: transparent;
        color: var(--text-color-secondary);
        transition: all 0.15s;
      }
      .chip.active {
        background: var(--primary-color);
        color: #0f172a;
        border-color: var(--primary-color);
      }
      .family-label {
        font-size: 0.7rem;
        color: var(--text-muted);
        margin: 4px 0 2px 0;
      }
      .main-area {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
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
      }
      .search-bar {
        padding: 8px 24px;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
      }
      .scale-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .scale-card {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
      }
      .scale-card__info {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .scale-name {
        font-weight: 600;
        font-size: 1rem;
      }
      .scale-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 0.8rem;
        color: var(--text-color-secondary);
        align-items: center;
      }
      .scale-card__actions {
        display: flex;
        gap: 4px;
        flex-shrink: 0;
      }
      @media (max-width: 767px) {
        .filter-panel {
          display: none;
        }
        .page-content {
          padding: 16px;
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <h1>{{ 'library.scale.title' | translate }}</h1>
        <p-button
          icon="pi pi-plus"
          [label]="'library.scale.new' | translate"
          (onClick)="router.navigate(['/library/scales/new'])"
        />
      </div>
      <div class="search-bar">
        <input
          pInputText
          [(ngModel)]="searchQuery"
          (input)="load()"
          [placeholder]="'library.scale.search_placeholder' | translate"
          style="width: 100%; max-width: 400px;"
        />
      </div>
    </div>

    <div class="page-layout">
      <aside class="filter-panel">
        <div>
          <div class="filter-section-title">{{ 'library.scale.filter_root' | translate }}</div>
          <div class="chip-group">
            @for (root of allRoots; track root) {
              <button
                class="chip"
                [class.active]="selectedRoots().has(root)"
                (click)="toggleRoot(root)"
              >
                {{ root }}
              </button>
            }
          </div>
        </div>
        <div>
          <div class="filter-section-title">{{ 'library.scale.filter_type' | translate }}</div>
          @for (family of families; track family.label) {
            <div class="family-label">{{ family.label }}</div>
            <div class="chip-group">
              @for (t of family.types; track t) {
                <button
                  class="chip"
                  [class.active]="selectedTypes().has(t)"
                  (click)="toggleType(t)"
                >
                  {{ typeLabel(t) }}
                </button>
              }
            </div>
          }
        </div>
        @if (hasFilters()) {
          <p-button
            severity="secondary"
            [text]="true"
            size="small"
            [label]="'library.scale.clear_filters' | translate"
            (onClick)="clearFilters()"
          />
        }
      </aside>

      <div class="main-area">
        <div class="page-content">
          @if (loading()) {
            @for (_ of [1, 2, 3]; track $index) {
              <p-skeleton height="60px" styleClass="w-full" />
            }
          } @else if (scales().length === 0) {
            <p-message severity="info" [text]="'library.scale.empty' | translate" />
          } @else {
            <div class="scale-list">
              @for (scale of scales(); track scale.id) {
                <div class="scale-card">
                  <div class="scale-card__info">
                    <span class="scale-name">{{ scale.name }}</span>
                    <div class="scale-meta">
                      <p-tag [value]="scale.root" severity="info" />
                      <p-tag [value]="typeLabel(scale.scaleType)" severity="secondary" />
                      <span>
                        {{ scale.fingerings.length }}
                        {{ 'library.scale.fingerings_count' | translate }}
                      </span>
                    </div>
                  </div>
                  <div class="scale-card__actions">
                    <p-button
                      [text]="true"
                      icon="pi pi-eye"
                      [ariaLabel]="'action.view' | translate"
                      (onClick)="router.navigate(['/library/scales', scale.id])"
                    />
                    <p-button
                      [text]="true"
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
    </div>
  `,
})
export class LibraryScalesPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly service = inject(ScaleService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly scales = signal<Scale[]>([])
  readonly loading = signal(false)
  readonly selectedRoots = signal<Set<ChromaticRoot>>(new Set())
  readonly selectedTypes = signal<Set<ScaleType>>(new Set())
  searchQuery = ''

  readonly allRoots = CHROMATIC_ROOTS
  readonly allTypes = SCALE_TYPES
  readonly families = SCALE_TYPE_FAMILIES
  readonly hasFilters = computed(
    () => this.selectedRoots().size > 0 || this.selectedTypes().size > 0,
  )

  typeLabel(t: ScaleType): string {
    return SCALE_TYPE_LABELS[t]
  }

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  toggleRoot(root: ChromaticRoot): void {
    this.selectedRoots.update((s) => {
      const next = new Set(s)
      next.has(root) ? next.delete(root) : next.add(root)
      return next
    })
    void this.load()
  }

  toggleType(type: ScaleType): void {
    this.selectedTypes.update((s) => {
      const next = new Set(s)
      next.has(type) ? next.delete(type) : next.add(type)
      return next
    })
    void this.load()
  }

  clearFilters(): void {
    this.selectedRoots.set(new Set())
    this.selectedTypes.set(new Set())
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
          scaleType: this.selectedTypes().size ? [...this.selectedTypes()] : undefined,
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
}
