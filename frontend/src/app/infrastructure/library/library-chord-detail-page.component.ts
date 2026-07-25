import { Component, OnInit, inject, signal } from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { FormGroup, FormsModule } from '@angular/forms'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Toast } from 'primeng/toast'
import { Message } from 'primeng/message'
import { Skeleton } from 'primeng/skeleton'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Dialog } from 'primeng/dialog'
import { Tag } from 'primeng/tag'
import { SelectButton } from 'primeng/selectbutton'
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
import { ChordDiagramComponent, type ChordDisplayMode } from './chord-diagram.component'

@Component({
  selector: 'app-library-chord-detail-page',
  standalone: true,
  imports: [
    TranslatePipe,
    FormsModule,
    Button,
    Toast,
    Message,
    Skeleton,
    ConfirmDialog,
    Dialog,
    Tag,
    SelectButton,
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
      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
        max-width: 1400px;
        margin: 0 auto;
        box-sizing: border-box;
      }
      .chord-meta-card {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 16px;
        padding: 20px;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
      }
      .chord-meta-card__left {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .chord-meta-card__right {
        flex-shrink: 0;
      }
      .chord-meta__subtitle {
        font-size: 0.95rem;
        color: var(--text-color-secondary);
      }
      .chord-meta__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .fingerings-section {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .fingerings-section__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px;
      }
      .fingerings-section__header h3 {
        margin: 0;
        font-size: 1rem;
        font-weight: 600;
      }
      .fingerings-section__header-actions {
        display: flex;
        align-items: center;
        gap: 12px;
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
      }
      .fingering-card__label {
        font-weight: 600;
        font-size: 0.9rem;
      }
      .fingering-card__actions {
        display: flex;
        gap: 4px;
      }
      .dialog-footer {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
      }
      @media (max-width: 767px) {
        .page-content {
          padding: 16px;
        }
        .chord-meta-card {
          flex-direction: column;
        }
        .fingerings-grid {
          grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
        }
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <!-- Editor dialog -->
    <p-dialog
      [visible]="showDialog()"
      (visibleChange)="!$event && cancelEditor()"
      [modal]="true"
      [header]="dialogTitle()"
      [style]="{ width: 'min(96vw, 760px)' }"
      [draggable]="false"
      [resizable]="false"
    >
      <app-chord-fingering-editor [form]="editorForm" (touched)="editorTouched.set(true)" />
      <ng-template #footer>
        <div class="dialog-footer">
          <p-button
            [outlined]="true"
            severity="secondary"
            [label]="'action.cancel' | translate"
            (onClick)="cancelEditor()"
          />
          <p-button
            [label]="'action.save' | translate"
            [disabled]="editorForm.invalid"
            (onClick)="editingId() ? saveEdit(editingId()!) : saveNew()"
          />
        </div>
      </ng-template>
    </p-dialog>

    <!-- Sticky header -->
    <div class="sticky-header">
      <div class="sticky-header__bar">
        <p-button [text]="true" icon="pi pi-arrow-left" (onClick)="navigateBack()" />
        <h1>{{ chord()?.name ?? '...' }}</h1>
        <div class="header-actions">
          <p-button
            [outlined]="true"
            severity="secondary"
            icon="pi pi-pencil"
            [label]="'action.edit' | translate"
            [disabled]="!chord()"
            (onClick)="editChord()"
          />
          <p-button
            [outlined]="true"
            severity="danger"
            icon="pi pi-trash"
            [label]="'action.delete' | translate"
            [disabled]="!chord()"
            (onClick)="confirmDeleteChord()"
          />
        </div>
      </div>
    </div>

    <div class="page-content">
      @if (loading()) {
        <p-skeleton height="120px" styleClass="w-full" />
        <p-skeleton height="200px" styleClass="w-full" />
      } @else if (loadError()) {
        <p-message severity="error" [text]="'library.chord.load_error' | translate" />
      } @else {
        <!-- Chord metadata card -->
        <div class="chord-meta-card">
          <div class="chord-meta-card__left">
            @if (chord()?.root || chord()?.quality) {
              <span class="chord-meta__subtitle">
                {{ chord()?.root }}
                @if (chord()?.quality) {
                  · {{ 'library.chord.quality.' + chord()!.quality | translate }}
                }
              </span>
            }
            @if ((chord()?.tags ?? []).length > 0) {
              <div class="chord-meta__tags">
                @for (tag of chord()?.tags ?? []; track tag) {
                  <p-tag [value]="tag" severity="secondary" />
                }
              </div>
            }
          </div>
          <div class="chord-meta-card__right">
            @if (chord()?.difficulty) {
              <p-tag severity="info" [value]="stars(chord()!.difficulty!)" />
            }
          </div>
        </div>

        <!-- Fingerings section -->
        <div class="fingerings-section">
          <div class="fingerings-section__header">
            <h3>{{ 'library.chord.fingering.title' | translate }}</h3>
            <div class="fingerings-section__header-actions">
              <p-selectbutton
                [options]="displayModeOptions"
                [ngModel]="displayMode()"
                [ngModelOptions]="{ standalone: true }"
                optionLabel="label"
                optionValue="value"
                [allowEmpty]="false"
                (onChange)="displayMode.set($event.value)"
              />
              <p-button
                [outlined]="true"
                severity="secondary"
                icon="pi pi-plus"
                [label]="'library.chord.fingering.add' | translate"
                (onClick)="startCreate()"
              />
            </div>
          </div>

          @if (fingerings().length === 0) {
            <p-message severity="info" [text]="'library.chord.fingering.empty' | translate" />
          }

          <div class="fingerings-grid">
            @for (f of fingerings(); track f.id) {
              <div class="fingering-card">
                <app-chord-diagram
                  [fingeringData]="f.fingeringData"
                  [displayMode]="displayMode()"
                  [root]="chord()?.root ?? null"
                />
                <span class="fingering-card__label">{{ f.label }}</span>
                @if (f.cagedShape) {
                  <p-tag
                    severity="secondary"
                    [value]="
                      ('library.chord.fingering.caged_shape' | translate) + ': ' + f.cagedShape
                    "
                  />
                }
                <div class="fingering-card__actions">
                  <p-button
                    [text]="true"
                    severity="secondary"
                    icon="pi pi-pencil"
                    [ariaLabel]="'action.edit' | translate"
                    (onClick)="startEdit(f)"
                  />
                  <p-button
                    [text]="true"
                    severity="danger"
                    icon="pi pi-trash"
                    [ariaLabel]="'action.delete' | translate"
                    (onClick)="confirmDelete(f)"
                  />
                </div>
              </div>
            }
          </div>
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
  readonly showDialog = signal(false)
  readonly editingId = signal<string | null>(null)
  readonly editingLabel = signal<string>('')
  readonly editorTouched = signal(false)
  readonly displayMode = signal<ChordDisplayMode>('none')
  // A getter, not a field: translations may still be loading when this
  // component is constructed (e.g. a fresh deep-link navigation), so
  // `this.t.instant(...)` can't be called just once at construction time —
  // it would permanently bake in the raw i18n key. Angular re-reads a
  // getter on every change detection cycle, so it picks up the real
  // translated text as soon as it's available.
  get displayModeOptions(): Array<{ value: ChordDisplayMode; label: string }> {
    return [
      { value: 'none', label: this.t.instant('library.chord.fingering.display_mode.none') },
      { value: 'note', label: this.t.instant('library.chord.fingering.display_mode.note') },
      { value: 'interval', label: this.t.instant('library.chord.fingering.display_mode.interval') },
    ]
  }

  readonly dialogTitle = () =>
    this.editingId() ? this.editingLabel() : this.t.instant('library.chord.fingering.add')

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

  stars(n: number): string {
    return '★'.repeat(n)
  }

  navigateBack(): void {
    void this.router.navigate(['/library/chords'])
  }

  editChord(): void {
    void this.router.navigate(['/library/chords', this.chordId, 'edit'])
  }

  confirmDeleteChord(): void {
    const chord = this.chord()
    if (!chord) return
    this.confirmationService.confirm({
      message: this.t.instant('library.chord.delete_confirm', { name: chord.name }),
      accept: async () => {
        try {
          await this.chordService.delete(this.chordId)
          void this.router.navigate(['/library/chords'])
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

  startCreate(): void {
    this.editingId.set(null)
    this.editingLabel.set('')
    this.resetEditorForm()
    this.showDialog.set(true)
  }

  startEdit(f: ChordFingering): void {
    this.editingId.set(f.id)
    this.editingLabel.set(f.label)
    this.editorForm.setValue({
      label: f.label,
      startFret: f.fingeringData.startFret,
      strings: [...f.fingeringData.strings],
      barre: f.fingeringData.barre,
      cagedShape: f.cagedShape,
    })
    this.showDialog.set(true)
  }

  cancelEditor(): void {
    this.showDialog.set(false)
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
        cagedShape: this.editorForm.controls.cagedShape.value,
      })
      this.cancelEditor()
      this.fingerings.set(await this.fingeringService.getAll(this.chordId))
    } catch (err) {
      this.showSaveError(err)
    }
  }

  async saveEdit(id: string): Promise<void> {
    if (this.editorForm.invalid) return
    try {
      await this.fingeringService.update(this.chordId, id, {
        label: this.editorForm.controls.label.value,
        fingeringData: extractChordFingeringData(this.editorForm),
        cagedShape: this.editorForm.controls.cagedShape.value,
      })
      this.cancelEditor()
      this.fingerings.set(await this.fingeringService.getAll(this.chordId))
    } catch (err) {
      this.showSaveError(err)
    }
  }

  private showSaveError(err: unknown): void {
    const status = (err as { status?: number })?.status
    this.messageService.add({
      severity: 'error',
      summary: this.t.instant('common.error'),
      detail:
        status === 409
          ? this.t.instant('library.chord.fingering.caged_shape_conflict')
          : this.t.instant('library.chord.fingering.save_error'),
    })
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
      cagedShape: null,
    })
  }
}
