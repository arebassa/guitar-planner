import { Component, OnInit, inject, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'

import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { Tooltip } from 'primeng/tooltip'
import { ScaleTypeService } from '../../application/scale-type.service'
import type { ScaleTypeWithCount } from '../../domain/scale'
import { INTERVAL_LABELS } from '../../domain/scale'

@Component({
  selector: 'app-library-scale-types-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    InputText,
    Message,
    Skeleton,
    Toast,
    ConfirmDialog,
    Tooltip,
  ],
  providers: [ConfirmationService, MessageService],
  styles: [
    `
      .page-layout {
        display: flex;
        flex-direction: column;
        min-height: calc(100vh - var(--topnav-height, 56px));
      }
      .main-area {
        flex: 1;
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
      .type-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .type-row {
        border: 1px solid var(--surface-border);
        border-radius: var(--radius);
        background: var(--surface-card);
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 16px;
      }
      .type-row__name {
        min-width: 160px;
        font-weight: 600;
        font-size: var(--text-base);
        color: var(--text-color);
        flex-shrink: 0;
      }
      .type-row__intervals {
        flex: 1;
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .interval-chip {
        padding: 1px 7px;
        border-radius: 4px;
        font-size: 0.75rem;
        font-weight: 600;
        background: color-mix(in srgb, var(--primary-color) 15%, transparent);
        color: var(--primary-color);
        border: 1px solid color-mix(in srgb, var(--primary-color) 30%, transparent);
      }
      .interval-chip--root {
        background: var(--primary-color);
        color: #0f172a;
        border-color: var(--primary-color);
      }
      .type-row__count {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        flex-shrink: 0;
        min-width: 80px;
        text-align: right;
      }
      .type-row__actions {
        display: flex;
        gap: 2px;
        flex-shrink: 0;
      }
      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .type-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 12px;
      }
      .type-grid-card {
        display: flex;
        flex-direction: column;
        padding: 16px 16px 8px;
        border: 1px solid var(--surface-border);
        border-radius: var(--radius, 6px);
        background: var(--surface-card);
        transition: border-color 0.15s;
        min-height: 100px;
      }
      .type-grid-card:hover {
        border-color: var(--primary-color);
      }
      .type-grid-card__name {
        font-size: 1rem;
        font-weight: 700;
        color: var(--primary-color);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .type-grid-card__meta {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        margin-top: 4px;
      }
      .type-grid-card__actions {
        display: flex;
        gap: 2px;
        margin-top: auto;
        padding-top: 8px;
        border-top: 1px solid var(--surface-border);
        opacity: 0;
        transition: opacity 0.15s;
      }
      .type-grid-card:hover .type-grid-card__actions {
        opacity: 1;
      }
      @media (max-width: 767px) {
        .type-row__intervals {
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
      <div class="main-area">
        <div class="page-header">
          <div class="header-text">
            <h1 class="page-title">{{ 'library.scale_type.title' | translate }}</h1>
            <p class="page-subtitle">{{ 'library.scale_type.subtitle' | translate }}</p>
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
              [label]="'library.scale_type.new' | translate"
              (onClick)="router.navigate(['/library/scale-types/new'])"
            />
          </div>
        </div>

        <div class="search-bar">
          <input
            pInputText
            class="search-input"
            [placeholder]="'library.scale_type.search_placeholder' | translate"
            [(ngModel)]="searchQuery"
            (input)="load()"
          />
        </div>

        @if (loading()) {
          @for (_ of [1, 2, 3, 4, 5]; track $index) {
            <p-skeleton height="52px" styleClass="w-full" />
          }
        } @else if (scaleTypes().length === 0) {
          <p-message
            severity="info"
            [text]="
              searchQuery
                ? ('library.scale_type.empty_filtered' | translate)
                : ('library.scale_type.empty' | translate)
            "
          />
        } @else if (viewMode() === 'list') {
          <div class="type-list">
            @for (st of scaleTypes(); track st.id) {
              <div class="type-row">
                <span class="type-row__name">{{ st.name }}</span>
                <div class="type-row__intervals">
                  @for (label of intervalLabels(st.intervals); track $index) {
                    <span class="interval-chip" [class.interval-chip--root]="label === '1'">{{
                      label
                    }}</span>
                  }
                </div>
                <span class="type-row__count">
                  {{ 'library.scale_type.scale_count' | translate: { count: st.scaleCount } }}
                </span>
                <div class="type-row__actions">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="router.navigate(['/library/scale-types', st.id, 'edit'])"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    [disabled]="st.scaleCount > 0"
                    [pTooltip]="
                      st.scaleCount > 0
                        ? ('library.scale_type.delete_blocked'
                          | translate: { count: st.scaleCount })
                        : null
                    "
                    (onClick)="confirmDelete(st)"
                  />
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="type-grid">
            @for (st of scaleTypes(); track st.id) {
              <div class="type-grid-card">
                <span class="type-grid-card__name">{{ st.name }}</span>
                <span class="type-grid-card__meta">
                  {{ st.intervals.length }}
                  {{ 'library.scale_type.notes_label' | translate }}
                </span>
                <div class="type-grid-card__actions" (click)="$event.stopPropagation()">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="router.navigate(['/library/scale-types', st.id, 'edit'])"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    [disabled]="st.scaleCount > 0"
                    [pTooltip]="
                      st.scaleCount > 0
                        ? ('library.scale_type.delete_blocked'
                          | translate: { count: st.scaleCount })
                        : null
                    "
                    (onClick)="confirmDelete(st)"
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
export class LibraryScaleTypesPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly service = inject(ScaleTypeService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly viewMode = signal<'list' | 'grid'>('list')
  readonly scaleTypes = signal<ScaleTypeWithCount[]>([])
  readonly loading = signal(false)
  searchQuery = ''

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  intervalLabels(intervals: number[]): string[] {
    return intervals.map((i) => INTERVAL_LABELS[i])
  }

  confirmDelete(st: ScaleTypeWithCount): void {
    if (st.scaleCount > 0) return
    this.confirmationService.confirm({
      message: this.t.instant('library.scale_type.delete_confirm', { name: st.name }),
      accept: async () => {
        try {
          await this.service.delete(st.id)
          await this.load()
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.scale_type.delete_error'),
          })
        }
      },
    })
  }

  async load(): Promise<void> {
    this.loading.set(true)
    try {
      this.scaleTypes.set(await this.service.getAll({ q: this.searchQuery || undefined }))
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.scale_type.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
