import { Component, OnInit, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { Tag } from 'primeng/tag'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ChordProgressionService } from '../../application/chord-progression.service'
import { ChordService } from '../../application/chord.service'
import type { ChordProgression } from '../../domain/chord-progression'

@Component({
  selector: 'app-library-chord-progressions-page',
  standalone: true,
  imports: [TranslatePipe, Button, Message, Skeleton, Tag, Toast, ConfirmDialog],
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
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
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
        <h1>{{ 'library.chord_progression.title' | translate }}</h1>
        <p-button
          icon="pi pi-plus"
          [label]="'library.chord_progression.new' | translate"
          (onClick)="router.navigate(['/library/chord-progressions/new'])"
        />
      </div>
    </div>

    <div class="page-content">
      @if (loading()) {
        @for (_ of [1, 2, 3]; track $index) {
          <p-skeleton height="60px" styleClass="w-full" />
        }
      } @else if (progressions().length === 0) {
        <p-message severity="info" [text]="'library.chord_progression.empty' | translate" />
      } @else {
        <div class="progression-list">
          @for (prog of progressions(); track prog.id) {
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
                  icon="pi pi-pencil"
                  [ariaLabel]="'action.edit' | translate"
                  (onClick)="router.navigate(['/library/chord-progressions', prog.id, 'edit'])"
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
    </div>
  `,
})
export class LibraryChordProgressionsPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly chordProgressionService = inject(ChordProgressionService)
  private readonly chordService = inject(ChordService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly progressions = signal<ChordProgression[]>([])
  readonly loading = signal(false)
  private readonly chordNameCache = new Map<string, string>()

  async ngOnInit(): Promise<void> {
    await Promise.all([this.loadProgressions(), this.loadChordCache()])
  }

  chordNameById(id: string): string {
    return this.chordNameCache.get(id) ?? id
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
      this.progressions.set(await this.chordProgressionService.getAll())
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
