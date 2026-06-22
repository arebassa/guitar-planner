import { Component, OnInit, inject, signal } from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { FormGroup } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ChordService } from '../../application/chord.service'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import type { Chord } from '../../domain/chord'
import type { ChordFingering } from '../../domain/chord-fingering'
import {
  ChordFingeringEditorComponent,
  createChordFingeringFormControls,
  extractChordFingeringData,
} from './chord-fingering-editor.component'
import { ChordDiagramComponent } from './chord-diagram.component'

@Component({
  selector: 'app-library-chord-detail-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Toast,
    Message,
    Skeleton,
    ConfirmDialog,
    ChordFingeringEditorComponent,
    ChordDiagramComponent,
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
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
      }
      .fingerings-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
        gap: 16px;
      }
      .fingering-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding: 12px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
        transition:
          border-color 0.15s,
          box-shadow 0.15s;
      }
      .fingering-card--editing {
        border-color: var(--primary-color);
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-color) 30%, transparent);
      }
      .fingering-card__label {
        font-weight: 600;
        font-size: 0.9rem;
      }
      .fingering-card__actions {
        display: flex;
        gap: 4px;
      }
      .editor-panel {
        padding: 16px;
        border: 1px solid var(--primary-color);
        border-radius: 8px;
        background: color-mix(in srgb, var(--primary-color) 5%, transparent);
      }
      .editor-panel__title {
        font-size: 0.85rem;
        font-weight: 600;
        color: var(--primary-color);
        margin: 0 0 12px;
      }
      .editor-actions {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
        margin-top: 12px;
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
        <p-button [text]="true" icon="pi pi-arrow-left" (onClick)="navigateBack()" />
        <h1>{{ chord()?.name ?? '...' }}</h1>
        <p-button
          icon="pi pi-plus"
          [label]="'library.chord.fingering.add' | translate"
          [disabled]="showCreateForm() || !!editingId()"
          (onClick)="startCreate()"
        />
      </div>
    </div>

    <div class="page-content">
      @if (loading()) {
        @for (_ of [1, 2, 3]; track $index) {
          <p-skeleton height="200px" styleClass="w-full" />
        }
      } @else if (loadError()) {
        <p-message severity="error" [text]="'library.chord.load_error' | translate" />
      } @else {
        <!-- Create form panel -->
        @if (showCreateForm()) {
          <div class="editor-panel">
            <p class="editor-panel__title">{{ 'library.chord.fingering.add' | translate }}</p>
            <app-chord-fingering-editor [form]="editorForm" (touched)="editorTouched.set(true)" />
            <div class="editor-actions">
              <p-button
                [outlined]="true"
                severity="secondary"
                [label]="'action.cancel' | translate"
                (onClick)="cancelEditor()"
              />
              <p-button
                [label]="'action.save' | translate"
                [disabled]="editorForm.invalid"
                (onClick)="saveNew()"
              />
            </div>
          </div>
        }

        <!-- Edit form panel (full-width, outside card grid) -->
        @if (editingId()) {
          <div class="editor-panel">
            <p class="editor-panel__title">{{ editingLabel() }}</p>
            <app-chord-fingering-editor [form]="editorForm" (touched)="editorTouched.set(true)" />
            <div class="editor-actions">
              <p-button
                [outlined]="true"
                severity="secondary"
                [label]="'action.cancel' | translate"
                (onClick)="cancelEditor()"
              />
              <p-button
                [label]="'action.save' | translate"
                [disabled]="editorForm.invalid"
                (onClick)="saveEdit(editingId()!)"
              />
            </div>
          </div>
        }

        <!-- Empty state -->
        @if (fingerings().length === 0 && !showCreateForm()) {
          <p-message severity="info" [text]="'library.chord.fingering.empty' | translate" />
        }

        <!-- Fingerings grid: cards always show diagram, editor panels are above -->
        <div class="fingerings-grid">
          @for (f of fingerings(); track f.id) {
            <div class="fingering-card" [class.fingering-card--editing]="editingId() === f.id">
              <app-chord-diagram [fingeringData]="f.fingeringData" />
              <span class="fingering-card__label">{{ f.label }}</span>
              <div class="fingering-card__actions">
                <p-button
                  [text]="true"
                  severity="secondary"
                  icon="pi pi-pencil"
                  [ariaLabel]="'action.edit' | translate"
                  [disabled]="showCreateForm() || !!editingId()"
                  (onClick)="startEdit(f)"
                />
                <p-button
                  [text]="true"
                  severity="danger"
                  icon="pi pi-trash"
                  [ariaLabel]="'action.delete' | translate"
                  [disabled]="showCreateForm() || !!editingId()"
                  (onClick)="confirmDelete(f)"
                />
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class LibraryChordDetailPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly chordService = inject(ChordService)
  private readonly fingeringService = inject(ChordFingeringService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly chord = signal<Chord | null>(null)
  readonly fingerings = signal<ChordFingering[]>([])
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly showCreateForm = signal(false)
  readonly editingId = signal<string | null>(null)
  readonly editingLabel = signal<string>('')
  readonly editorTouched = signal(false)

  editorForm = new FormGroup({ ...createChordFingeringFormControls() })

  private get chordId(): string {
    return this.route.snapshot.paramMap.get('id')!
  }

  async ngOnInit(): Promise<void> {
    this.loading.set(true)
    try {
      const [chord, fingerings] = await Promise.all([
        this.chordService.getById(this.chordId),
        this.fingeringService.getAll(this.chordId),
      ])
      this.chord.set(chord)
      this.fingerings.set(fingerings)
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  navigateBack(): void {
    void this.router.navigate(['/library/chords'])
  }

  startCreate(): void {
    this.editingId.set(null)
    this.editingLabel.set('')
    this.resetEditorForm()
    this.showCreateForm.set(true)
  }

  startEdit(f: ChordFingering): void {
    this.showCreateForm.set(false)
    this.editingId.set(f.id)
    this.editingLabel.set(f.label)
    this.editorForm.setValue({
      label: f.label,
      startFret: f.fingeringData.startFret,
      strings: [...f.fingeringData.strings],
      barre: f.fingeringData.barre,
    })
  }

  cancelEditor(): void {
    this.showCreateForm.set(false)
    this.editingId.set(null)
    this.editingLabel.set('')
    this.resetEditorForm()
  }

  async saveNew(): Promise<void> {
    if (this.editorForm.invalid) return
    try {
      await this.fingeringService.create(this.chordId, {
        label: this.editorForm.controls.label.value,
        fingeringData: extractChordFingeringData(this.editorForm),
      })
      this.cancelEditor()
      this.fingerings.set(await this.fingeringService.getAll(this.chordId))
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord.fingering.save_error'),
      })
    }
  }

  async saveEdit(id: string): Promise<void> {
    if (this.editorForm.invalid) return
    try {
      await this.fingeringService.update(this.chordId, id, {
        label: this.editorForm.controls.label.value,
        fingeringData: extractChordFingeringData(this.editorForm),
      })
      this.cancelEditor()
      this.fingerings.set(await this.fingeringService.getAll(this.chordId))
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.chord.fingering.save_error'),
      })
    }
  }

  confirmDelete(f: ChordFingering): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.chord.fingering.delete_confirm', { label: f.label }),
      accept: async () => {
        try {
          await this.fingeringService.delete(this.chordId, f.id)
          this.fingerings.set(await this.fingeringService.getAll(this.chordId))
        } catch {
          this.messageService.add({
            severity: 'error',
            summary: this.t.instant('common.error'),
            detail: this.t.instant('library.chord.fingering.delete_error'),
          })
        }
      },
    })
  }

  private resetEditorForm(): void {
    this.editorTouched.set(false)
    this.editorForm.reset({
      label: '',
      startFret: 1,
      strings: Array.from({ length: 6 }, () => ({ type: 'open' as const })),
      barre: null,
    })
  }
}
