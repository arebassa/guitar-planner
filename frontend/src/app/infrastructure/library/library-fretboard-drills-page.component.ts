import { Component, OnInit, inject, signal } from '@angular/core'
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
import { FretboardDrillService } from '../../application/fretboard-drill.service'
import type { FretboardDrill } from '../../domain/fretboard-drill'

@Component({
  selector: 'app-library-fretboard-drills-page',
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
      .sticky-header__subtitle {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        margin: 0;
        flex: 1;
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
      .drill-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .drill-card {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        padding: 12px 16px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
      }
      .drill-card__info {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .drill-name {
        font-weight: 600;
      }
      .drill-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 0.8rem;
        color: var(--text-color-secondary);
      }
      .drill-card__actions {
        display: flex;
        gap: 4px;
        flex-shrink: 0;
      }
      @media (max-width: 767px) {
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
        <div>
          <h1>{{ 'library.fretboard_drill.title' | translate }}</h1>
          <p class="sticky-header__subtitle">
            {{ 'library.fretboard_drill.subtitle' | translate }}
          </p>
        </div>
        <p-button
          icon="pi pi-plus"
          [label]="'library.fretboard_drill.new' | translate"
          (onClick)="router.navigate(['/library/fretboard-drills/new'])"
        />
      </div>
      <div class="search-bar">
        <input
          pInputText
          [(ngModel)]="searchQuery"
          (input)="onSearch()"
          [placeholder]="'library.fretboard_drill.search_placeholder' | translate"
          style="width: 100%; max-width: 400px;"
        />
      </div>
    </div>

    <div class="page-content">
      @if (loading()) {
        @for (_ of [1, 2, 3]; track $index) {
          <p-skeleton height="60px" styleClass="w-full" />
        }
      } @else if (drills().length === 0) {
        <p-message
          severity="info"
          [text]="
            searchQuery
              ? ('library.fretboard_drill.empty_filtered' | translate)
              : ('library.fretboard_drill.empty' | translate)
          "
        />
      } @else {
        <div class="drill-list">
          @for (drill of drills(); track drill.id) {
            <div class="drill-card">
              <div class="drill-card__info">
                <span class="drill-name">{{ drill.name }}</span>
                <div class="drill-meta">
                  <span>{{
                    'library.fretboard_drill.fret_range'
                      | translate: { from: drill.fretFrom, to: drill.fretTo }
                  }}</span>
                  <span>·</span>
                  <span
                    >{{ drill.strings.length }}
                    {{ 'library.fretboard_drill.strings' | translate }}</span
                  >
                  <span>·</span>
                  <span
                    >{{ drill.allowedNotes.length }}
                    {{ 'library.fretboard_drill.notes' | translate }}</span
                  >
                </div>
                <div>
                  <p-tag [value]="timerLabel(drill)" severity="secondary" />
                </div>
              </div>
              <div class="drill-card__actions">
                <p-button
                  [text]="true"
                  icon="pi pi-pencil"
                  [ariaLabel]="'action.edit' | translate"
                  (onClick)="router.navigate(['/library/fretboard-drills', drill.id, 'edit'])"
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
    </div>
  `,
})
export class LibraryFretboardDrillsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly service = inject(FretboardDrillService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly drills = signal<FretboardDrill[]>([])
  readonly loading = signal(false)
  searchQuery = ''

  async ngOnInit(): Promise<void> {
    await this.load()
  }

  onSearch(): void {
    void this.load()
  }

  timerLabel(drill: FretboardDrill): string {
    if (drill.timer.mode === 'countdown') return `${drill.timer.seconds}s`
    if (drill.timer.mode === 'metronome') return `${drill.timer.bpm} BPM`
    return this.t.instant('library.fretboard_drill.timer_free')
  }

  confirmDelete(drill: FretboardDrill): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.fretboard_drill.delete_confirm', { name: drill.name }),
      accept: async () => {
        try {
          const result = await this.service.delete(drill.id)
          if (result.affectedExercises > 0) {
            this.messageService.add({
              severity: 'warn',
              summary: this.t.instant('library.fretboard_drill.deleted'),
              detail: this.t.instant('library.fretboard_drill.delete_affected', {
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
            detail: this.t.instant('library.fretboard_drill.delete_error'),
          })
        }
      },
    })
  }

  private async load(): Promise<void> {
    this.loading.set(true)
    try {
      this.drills.set(await this.service.getAll(this.searchQuery || undefined))
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.fretboard_drill.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }
}
