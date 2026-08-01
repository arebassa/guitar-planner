import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Dialog } from 'primeng/dialog'
import { Skeleton } from 'primeng/skeleton'
import { Tab, TabList, TabPanel, TabPanels, Tabs } from 'primeng/tabs'
import { Toast } from 'primeng/toast'
import { MessageService } from 'primeng/api'
import { TriadShapeService } from '../../application/triad-shape.service'
import { TriadShapeDiagramComponent } from './triad-shape-diagram.component'
import { TriadShapeEditorComponent } from './triad-shape-editor.component'
import {
  TRIAD_INVERSIONS,
  TRIAD_QUALITIES,
  TRIAD_STRING_SETS,
  type TriadInversion,
  type TriadQuality,
  type TriadShape,
  type TriadShapeNote,
  type TriadStringSet,
} from '../../domain/triad-shape'

@Component({
  selector: 'app-library-triad-shapes-page',
  standalone: true,
  imports: [
    TranslatePipe,
    Button,
    Dialog,
    Skeleton,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
    Toast,
    TriadShapeDiagramComponent,
    TriadShapeEditorComponent,
  ],
  styles: [
    `
      .page-layout {
        display: flex;
        flex-direction: column;
        gap: 16px;
        padding: 24px;
        max-width: 960px;
        margin: 0 auto;
      }

      .page-header {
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

      .shape-grid {
        display: grid;
        grid-template-columns: 120px repeat(3, 1fr);
        gap: 8px;
        justify-items: center;
      }

      .shape-grid__corner {
        /* empty */
      }

      .shape-grid__col-header,
      .shape-grid__row-header {
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 600;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
        text-align: center;
      }

      .shape-cell {
        width: min(96px, 100%);
        aspect-ratio: 1;
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        background: var(--surface-card);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8px;
        cursor: pointer;
        transition:
          border-color 0.15s,
          background 0.15s;
      }

      .shape-cell:hover {
        border-color: var(--primary-color);
        background: var(--surface-hover);
      }

      @media (max-width: 767px) {
        .page-layout {
          padding: 16px;
        }
        .shape-grid {
          grid-template-columns: 72px repeat(3, 1fr);
          gap: 4px;
        }
        .shape-grid__row-header,
        .shape-grid__col-header {
          font-size: var(--text-xs);
        }
      }
    `,
  ],
  template: `
    <p-toast />

    <div class="page-layout">
      <div class="page-header">
        <h1 class="page-title">{{ 'library.triad_shape.title' | translate }}</h1>
        <p class="page-subtitle">{{ 'library.triad_shape.subtitle' | translate }}</p>
      </div>

      @if (loading()) {
        <div class="grid-skeleton">
          @for (_ of [1, 2, 3, 4]; track _) {
            <p-skeleton height="240px" styleClass="w-full mb-2" />
          }
        </div>
      } @else {
        <p-tabs [value]="activeQuality()" (valueChange)="activeQuality.set($any($event))">
          <p-tablist>
            @for (quality of qualities; track quality) {
              <p-tab [value]="quality">{{
                'library.triad_shape.quality.' + quality | translate
              }}</p-tab>
            }
          </p-tablist>
          <p-tabpanels>
            @for (quality of qualities; track quality) {
              <p-tabpanel [value]="quality">
                <div class="shape-grid">
                  <div class="shape-grid__corner"></div>
                  @for (inversion of inversions; track inversion) {
                    <div class="shape-grid__col-header">
                      {{ 'library.triad_shape.inversion.' + inversion | translate }}
                    </div>
                  }
                  @for (stringSet of stringSets; track stringSet) {
                    <div class="shape-grid__row-header">
                      {{ 'library.triad_shape.string_set.' + stringSet | translate }}
                    </div>
                    @for (inversion of inversions; track inversion) {
                      @if (shapeAt(stringSet, inversion); as cellShape) {
                        <button type="button" class="shape-cell" (click)="openEditor(cellShape)">
                          <app-triad-shape-diagram [shape]="cellShape" size="small" />
                        </button>
                      }
                    }
                  }
                </div>
              </p-tabpanel>
            }
          </p-tabpanels>
        </p-tabs>
      }
    </div>

    @if (editingShape(); as shape) {
      <p-dialog
        [visible]="true"
        (visibleChange)="closeEditor()"
        [header]="editorTitle(shape)"
        [modal]="true"
        [draggable]="false"
        [style]="{ width: '420px' }"
      >
        <app-triad-shape-editor #editor [shape]="shape" />

        <ng-template #footer>
          <p-button
            [text]="true"
            severity="secondary"
            [label]="'library.triad_shape.restore' | translate"
            (onClick)="restoreOriginal(shape)"
          />
          <p-button
            [text]="true"
            severity="secondary"
            [label]="'action.cancel' | translate"
            (onClick)="closeEditor()"
          />
          <p-button
            [label]="'action.save' | translate"
            (onClick)="save(shape, editorRef()!.extractNotes())"
          />
        </ng-template>
      </p-dialog>
    }
  `,
})
export class LibraryTriadShapesPageComponent implements OnInit {
  private readonly triadShapeService = inject(TriadShapeService)
  private readonly messageService = inject(MessageService)
  private readonly t = inject(TranslateService)

  readonly qualities = TRIAD_QUALITIES
  readonly stringSets = TRIAD_STRING_SETS
  readonly inversions = TRIAD_INVERSIONS

  readonly shapes = signal<TriadShape[]>([])
  readonly loading = signal(false)
  readonly activeQuality = signal<TriadQuality>('major')
  readonly editingShape = signal<TriadShape | null>(null)

  readonly editorRef = viewChild(TriadShapeEditorComponent)

  readonly shapesForActiveQuality = computed<TriadShape[]>(() =>
    this.shapes().filter((s) => s.quality === this.activeQuality()),
  )

  ngOnInit(): void {
    void this.loadShapes()
  }

  async loadShapes(): Promise<void> {
    this.loading.set(true)
    try {
      this.shapes.set(await this.triadShapeService.getAll())
    } catch {
      this.messageService.add({
        severity: 'error',
        detail: this.t.instant('library.triad_shape.load_error'),
      })
    } finally {
      this.loading.set(false)
    }
  }

  shapeAt(stringSet: TriadStringSet, inversion: TriadInversion): TriadShape | undefined {
    return this.shapesForActiveQuality().find(
      (s) => s.stringSet === stringSet && s.inversion === inversion,
    )
  }

  editorTitle(shape: TriadShape): string {
    const quality = this.t.instant('library.triad_shape.quality.' + shape.quality)
    const stringSet = this.t.instant('library.triad_shape.string_set.' + shape.stringSet)
    const inversion = this.t.instant('library.triad_shape.inversion.' + shape.inversion)
    return `${quality} · ${stringSet} · ${inversion}`
  }

  openEditor(shape: TriadShape): void {
    this.editingShape.set(shape)
  }

  closeEditor(): void {
    this.editingShape.set(null)
  }

  async save(shape: TriadShape, notes: TriadShapeNote[]): Promise<void> {
    try {
      const updated = await this.triadShapeService.update(shape.id, notes)
      this.shapes.update((all) => all.map((s) => (s.id === updated.id ? updated : s)))
      this.closeEditor()
      this.messageService.add({
        severity: 'success',
        summary: this.t.instant('library.triad_shape.save_success'),
      })
    } catch {
      this.messageService.add({
        severity: 'error',
        detail: this.t.instant('library.triad_shape.save_error'),
      })
    }
  }

  async restoreOriginal(shape: TriadShape): Promise<void> {
    try {
      const updated = await this.triadShapeService.restoreDefault(shape.id)
      this.shapes.update((all) => all.map((s) => (s.id === updated.id ? updated : s)))
      if (this.editingShape()?.id === shape.id) this.closeEditor()
      this.messageService.add({
        severity: 'success',
        summary: this.t.instant('library.triad_shape.restore_success'),
      })
    } catch {
      this.messageService.add({
        severity: 'error',
        detail: this.t.instant('library.triad_shape.restore_error'),
      })
    }
  }
}
