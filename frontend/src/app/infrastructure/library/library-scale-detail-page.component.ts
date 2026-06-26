import { Component, OnInit, inject, signal } from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { Toast } from 'primeng/toast'
import { ConfirmDialog } from 'primeng/confirmdialog'
import { Skeleton } from 'primeng/skeleton'
import { ConfirmationService, MessageService } from 'primeng/api'
import { ScaleService } from '../../application/scale.service'
import type { Scale, ScaleFingering, ScalePosition } from '../../domain/scale'
import { ScaleFingeringDiagramComponent } from './scale-fingering-diagram.component'
import { ScaleFingeringEditorComponent } from './scale-fingering-editor.component'

@Component({
  selector: 'app-library-scale-detail-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Message,
    Toast,
    ConfirmDialog,
    Skeleton,
    ScaleFingeringDiagramComponent,
    ScaleFingeringEditorComponent,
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
        gap: 16px;
        padding: 12px 24px;
      }
      .scale-title {
        font-size: 1.3rem;
        font-weight: 700;
        flex: 1;
      }
      .page-content {
        display: flex;
        flex-direction: column;
        gap: 24px;
        padding: 24px;
      }
      .section-title {
        font-size: 0.85rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-color-secondary);
        margin-bottom: 12px;
      }
      .fingering-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .fingering-card {
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 12px 16px;
        background: var(--surface-card);
      }
      .fingering-card__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
      }
      .fingering-label {
        font-weight: 600;
      }
      .fingering-actions {
        display: flex;
        gap: 4px;
      }
      .editor-card {
        border: 1px solid var(--primary-color);
        border-radius: 8px;
        padding: 16px;
        background: var(--surface-card);
      }
      .editor-title {
        font-size: 0.85rem;
        font-weight: 700;
        color: var(--primary-color);
        margin-bottom: 12px;
      }
      .meta-tags {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .meta-tag {
        padding: 2px 10px;
        border-radius: 4px;
        font-size: 0.78rem;
        background: var(--surface-ground);
        color: var(--text-color-secondary);
      }
    `,
  ],
  template: `
    <p-toast />
    <p-confirmdialog />

    <div class="sticky-header">
      <div class="sticky-header__bar">
        <p-button
          [text]="true"
          icon="pi pi-arrow-left"
          (onClick)="router.navigate(['/library/scales'])"
        />
        <span class="scale-title">{{ scale()?.name ?? '' }}</span>
        <p-button
          [text]="true"
          icon="pi pi-pencil"
          [label]="'action.edit' | translate"
          (onClick)="router.navigate(['/library/scales', scale()?.id, 'edit'])"
        />
      </div>
    </div>

    <div class="page-content">
      @if (loading()) {
        <p-skeleton height="200px" styleClass="w-full" />
      } @else if (loadError()) {
        <p-message severity="error" [text]="'library.scale.load_error' | translate" />
      } @else if (scale()) {
        <div class="meta-tags">
          <span class="meta-tag">{{ scale()!.root }}</span>
          <span class="meta-tag">{{ scale()!.scaleType.name }}</span>
        </div>

        <!-- Fingering editor (inline) -->
        @if (showEditor()) {
          <div class="editor-card">
            <div class="editor-title">
              {{
                (editingFingering()
                  ? 'library.scale.edit_fingering'
                  : 'library.scale.new_fingering'
                ) | translate
              }}
            </div>
            <app-scale-fingering-editor
              [fingeringToEdit]="editingFingering()"
              [root]="scale()!.root"
              [scaleType]="scale()!.scaleType"
              [nextOrder]="scale()!.fingerings.length + 1"
              (saved)="onFingeringSaved($event)"
              (cancelled)="showEditor.set(false); editingFingering.set(null)"
            />
          </div>
        }

        <!-- Fingerings section -->
        <div>
          <div
            style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"
          >
            <div class="section-title">{{ 'library.scale.fingerings' | translate }}</div>
            @if (!showEditor()) {
              <p-button
                size="small"
                icon="pi pi-plus"
                [label]="'library.scale.add_fingering' | translate"
                (onClick)="showEditor.set(true); editingFingering.set(null)"
              />
            }
          </div>

          @if (scale()!.fingerings.length === 0 && !showEditor()) {
            <p-message severity="info" [text]="'library.scale.no_fingerings' | translate" />
          } @else {
            <div class="fingering-list">
              @for (f of scale()!.fingerings; track f.id) {
                <div class="fingering-card">
                  <div class="fingering-card__header">
                    <span class="fingering-label">{{ f.label }}</span>
                    <div class="fingering-actions">
                      <p-button
                        [text]="true"
                        size="small"
                        icon="pi pi-pencil"
                        (onClick)="editingFingering.set(f); showEditor.set(true)"
                      />
                      <p-button
                        [text]="true"
                        size="small"
                        severity="danger"
                        icon="pi pi-trash"
                        (onClick)="confirmDeleteFingering(f)"
                      />
                    </div>
                  </div>
                  <app-scale-fingering-diagram
                    [fingering]="f"
                    [root]="scale()!.root"
                    [scaleType]="scale()!.scaleType"
                    displayMode="note"
                    size="md"
                  />
                </div>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class LibraryScaleDetailPageComponent implements OnInit {
  readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly service = inject(ScaleService)
  private readonly confirmationService = inject(ConfirmationService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly scale = signal<Scale | null>(null)
  readonly loading = signal(false)
  readonly loadError = signal(false)
  readonly showEditor = signal(false)
  readonly editingFingering = signal<ScaleFingering | null>(null)

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')
    if (!id) {
      void this.router.navigate(['/library/scales'])
      return
    }
    await this.load(id)
  }

  async onFingeringSaved(data: {
    label: string
    startFret: number
    fretSpan: number
    positions: ScalePosition[]
  }): Promise<void> {
    const scale = this.scale()
    if (!scale) return
    try {
      const editing = this.editingFingering()
      if (editing) {
        await this.service.updateFingering(scale.id, editing.id, data)
      } else {
        await this.service.addFingering(scale.id, {
          ...data,
          order: scale.fingerings.length + 1,
        })
      }
      this.showEditor.set(false)
      this.editingFingering.set(null)
      await this.load(scale.id)
    } catch {
      this.messageService.add({
        severity: 'error',
        summary: this.t.instant('common.error'),
        detail: this.t.instant('library.scale.save_error'),
      })
    }
  }

  confirmDeleteFingering(f: ScaleFingering): void {
    this.confirmationService.confirm({
      message: this.t.instant('library.scale.delete_fingering_confirm', { label: f.label }),
      accept: async () => {
        try {
          await this.service.deleteFingering(this.scale()!.id, f.id)
          await this.load(this.scale()!.id)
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

  private async load(id: string): Promise<void> {
    this.loading.set(true)
    this.loadError.set(false)
    try {
      this.scale.set(await this.service.getById(id))
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }
}
