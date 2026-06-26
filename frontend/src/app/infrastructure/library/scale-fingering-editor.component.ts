import { Component, EventEmitter, Input, OnChanges, Output, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Select } from 'primeng/select'
import { ScaleFingeringDiagramComponent } from './scale-fingering-diagram.component'
import type { ScaleFingering, ScalePosition, ScaleDisplayMode } from '../../domain/scale'
import { type ChromaticRoot, type ScaleType } from '../../domain/scale'

interface CellKey {
  string: number
  fret: number
}

function cellKey(s: number, f: number): string {
  return `${s}-${f}`
}

@Component({
  selector: 'app-scale-fingering-editor',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    InputText,
    InputNumber,
    Select,
    ScaleFingeringDiagramComponent,
  ],
  styles: [
    `
      :host {
        display: block;
      }
      .editor-layout {
        display: flex;
        gap: 24px;
        flex-wrap: wrap;
        align-items: flex-start;
      }
      .editor-controls {
        display: flex;
        flex-direction: column;
        gap: 12px;
        flex: 0 0 auto;
      }
      .editor-preview {
        flex: 0 0 auto;
      }
      .grid-wrap {
        overflow-x: auto;
      }
      .fret-grid {
        display: grid;
        user-select: none;
      }
      .grid-header-row {
        display: flex;
      }
      .grid-row {
        display: flex;
        align-items: center;
      }
      .string-label {
        width: 28px;
        font-size: 0.78rem;
        color: var(--text-color-secondary);
        text-align: center;
        flex-shrink: 0;
      }
      .fret-label {
        width: 40px;
        font-size: 0.7rem;
        color: var(--text-color-secondary);
        text-align: center;
        flex-shrink: 0;
      }
      .cell {
        width: 40px;
        height: 32px;
        border: 1px solid var(--surface-border);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        position: relative;
        font-size: 0.75rem;
        font-weight: 600;
        transition: background 0.1s;
      }
      .cell:hover {
        background: var(--surface-hover);
      }
      .cell.active {
        background: var(--surface-200, #1e293b);
      }
      .cell.root {
        background: var(--primary-color);
        color: #0f172a;
      }
      .finger-overlay {
        position: absolute;
        top: 1px;
        right: 2px;
        font-size: 0.6rem;
        color: var(--primary-color);
        line-height: 1;
      }
      .controls-row {
        display: flex;
        gap: 8px;
        align-items: center;
        flex-wrap: wrap;
      }
      .field-row {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .field-row label {
        font-size: 0.78rem;
        color: var(--text-color-secondary);
      }
      .legend {
        display: flex;
        gap: 12px;
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        align-items: center;
      }
      .legend-item {
        display: flex;
        gap: 4px;
        align-items: center;
      }
      .legend-dot {
        width: 12px;
        height: 12px;
        border-radius: 2px;
      }
      .actions {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
        margin-top: 12px;
      }
      .display-mode-row {
        display: flex;
        gap: 6px;
      }
      .mode-btn {
        padding: 2px 8px;
        font-size: 0.75rem;
        border: 1px solid var(--surface-border);
        border-radius: 4px;
        cursor: pointer;
        background: transparent;
        color: var(--text-color-secondary);
      }
      .mode-btn.active {
        background: var(--primary-color);
        color: #0f172a;
        border-color: var(--primary-color);
      }
    `,
  ],
  template: `
    <div class="editor-layout">
      <div class="editor-controls">
        <div class="field-row">
          <label>{{ 'library.scale.fingering_label' | translate }}</label>
          <input pInputText [(ngModel)]="label" style="width:180px" [placeholder]="'Posición 1'" />
        </div>

        <div class="controls-row">
          <div class="field-row">
            <label>{{ 'library.scale.start_fret' | translate }}</label>
            <p-inputnumber
              [(ngModel)]="startFret"
              [min]="0"
              [max]="17"
              [inputStyle]="{ width: '60px' }"
              (ngModelChange)="onStartFretChange()"
            />
          </div>
          <div class="field-row">
            <label>{{ 'library.scale.fret_span' | translate }}</label>
            <p-inputnumber
              [(ngModel)]="fretSpan"
              [min]="4"
              [max]="7"
              [inputStyle]="{ width: '60px' }"
              (ngModelChange)="buildGrid()"
            />
          </div>
        </div>

        <div class="field-row">
          <label>{{ 'library.scale.finger_number' | translate }}</label>
          <p-select
            [(ngModel)]="activeFinger"
            [options]="fingerOptions"
            optionLabel="label"
            optionValue="value"
            [style]="{ width: '120px' }"
          />
        </div>

        <div class="legend">
          <span class="legend-item">
            <span class="legend-dot" style="background: var(--text-color)"></span>
            {{ 'library.scale.legend_note' | translate }}
          </span>
          <span class="legend-item">
            <span class="legend-dot" style="background: var(--primary-color)"></span>
            {{ 'library.scale.legend_root' | translate }}
          </span>
        </div>

        <div style="font-size:0.75rem;color:var(--text-color-secondary)">
          {{ 'library.scale.click_hint' | translate }}<br />
          {{ 'library.scale.right_click_hint' | translate }}
        </div>

        <div class="grid-wrap">
          <div class="grid-header-row">
            <div class="string-label"></div>
            @for (fi of fretRange; track fi) {
              <div class="fret-label">{{ startFret + fi }}</div>
            }
          </div>
          @for (s of stringRange; track s) {
            <div class="grid-row">
              <div class="string-label">{{ s }}</div>
              @for (fi of fretRange; track fi) {
                <div
                  class="cell"
                  [class.active]="isActive(s, startFret + fi)"
                  [class.root]="isRoot(s, startFret + fi)"
                  (click)="toggleCell(s, startFret + fi)"
                  (contextmenu)="$event.preventDefault(); toggleRoot(s, startFret + fi)"
                  [title]="
                    isActive(s, startFret + fi)
                      ? ('library.scale.right_click_root' | translate)
                      : ''
                  "
                >
                  @if (getFinger(s, startFret + fi); as f) {
                    <span class="finger-overlay">{{ f }}</span>
                  }
                </div>
              }
            </div>
          }
        </div>

        <div class="actions">
          <p-button
            type="button"
            severity="secondary"
            [outlined]="true"
            [label]="'action.cancel' | translate"
            (onClick)="cancelled.emit()"
          />
          <p-button
            type="button"
            [label]="
              fingeringToEdit
                ? ('action.save' | translate)
                : ('library.scale.add_fingering' | translate)
            "
            [disabled]="!canSave"
            (onClick)="save()"
          />
        </div>
      </div>

      <div class="editor-preview">
        <div style="font-size:0.78rem;color:var(--text-color-secondary);margin-bottom:6px">
          {{ 'library.scale.preview' | translate }}
        </div>
        <div class="display-mode-row" style="margin-bottom:8px">
          @for (m of displayModes; track m.value) {
            <button
              class="mode-btn"
              [class.active]="previewMode === m.value"
              (click)="previewMode = m.value"
            >
              {{ m.label }}
            </button>
          }
        </div>
        @if (previewFingering) {
          <app-scale-fingering-diagram
            [fingering]="previewFingering"
            [displayMode]="previewMode"
            [root]="root"
            [scaleType]="scaleType"
            size="md"
          />
        }
      </div>
    </div>
  `,
})
export class ScaleFingeringEditorComponent implements OnChanges {
  @Input() fingeringToEdit: ScaleFingering | null = null
  @Input() root: ChromaticRoot = 'C'
  @Input() scaleType: ScaleType = 'major'
  @Input() nextOrder = 1
  @Output() saved = new EventEmitter<{
    label: string
    startFret: number
    fretSpan: number
    positions: ScalePosition[]
  }>()
  @Output() cancelled = new EventEmitter<void>()

  label = ''
  startFret = 0
  fretSpan = 5
  activeFinger: number | null = null
  previewMode: ScaleDisplayMode = 'note'

  private activePositions = new Map<string, ScalePosition>()

  readonly fingerOptions = [
    { value: null, label: 'Sin dedo' },
    { value: 1, label: '1 (índice)' },
    { value: 2, label: '2 (medio)' },
    { value: 3, label: '3 (anular)' },
    { value: 4, label: '4 (meñique)' },
  ]

  readonly displayModes: Array<{ value: ScaleDisplayMode; label: string }> = [
    { value: 'empty', label: 'Posición' },
    { value: 'note', label: 'Nota' },
    { value: 'interval', label: 'Intervalo' },
    { value: 'finger', label: 'Dedo' },
  ]

  readonly stringRange = [1, 2, 3, 4, 5, 6]
  get fretRange(): number[] {
    return Array.from({ length: this.fretSpan }, (_, i) => i)
  }

  get canSave(): boolean {
    return (
      this.label.trim().length > 0 &&
      this.activePositions.size > 0 &&
      [...this.activePositions.values()].some((p) => p.isRoot)
    )
  }

  get previewFingering(): ScaleFingering | null {
    if (this.activePositions.size === 0) return null
    return {
      id: 'preview',
      scaleId: '',
      label: this.label,
      order: this.nextOrder,
      startFret: this.startFret,
      fretSpan: this.fretSpan,
      positions: [...this.activePositions.values()],
      createdAt: '',
      updatedAt: '',
    }
  }

  ngOnChanges(): void {
    if (this.fingeringToEdit) {
      this.label = this.fingeringToEdit.label
      this.startFret = this.fingeringToEdit.startFret
      this.fretSpan = this.fingeringToEdit.fretSpan
      this.activePositions.clear()
      for (const pos of this.fingeringToEdit.positions) {
        this.activePositions.set(cellKey(pos.string, pos.fret), { ...pos })
      }
    } else {
      this.label = ''
      this.startFret = 0
      this.fretSpan = 5
      this.activePositions.clear()
    }
  }

  buildGrid(): void {
    /* triggers re-render via fretRange getter */
  }

  onStartFretChange(): void {
    /* triggers re-render */
  }

  isActive(s: number, fret: number): boolean {
    return this.activePositions.has(cellKey(s, fret))
  }

  isRoot(s: number, fret: number): boolean {
    return this.activePositions.get(cellKey(s, fret))?.isRoot ?? false
  }

  getFinger(s: number, fret: number): number | undefined {
    return this.activePositions.get(cellKey(s, fret))?.finger
  }

  toggleCell(s: number, fret: number): void {
    const key = cellKey(s, fret)
    if (this.activePositions.has(key)) {
      this.activePositions.delete(key)
    } else {
      this.activePositions.set(key, {
        string: s,
        fret,
        isRoot: false,
        finger: (this.activeFinger ?? undefined) as 1 | 2 | 3 | 4 | undefined,
      })
    }
    // trigger signal update
    this.activePositions = new Map(this.activePositions)
  }

  toggleRoot(s: number, fret: number): void {
    const key = cellKey(s, fret)
    const pos = this.activePositions.get(key)
    if (!pos) {
      // activate as root directly
      this.activePositions.set(key, { string: s, fret, isRoot: true })
    } else {
      this.activePositions.set(key, { ...pos, isRoot: !pos.isRoot })
    }
    this.activePositions = new Map(this.activePositions)
  }

  save(): void {
    if (!this.canSave) return
    this.saved.emit({
      label: this.label.trim(),
      startFret: this.startFret,
      fretSpan: this.fretSpan,
      positions: [...this.activePositions.values()],
    })
  }
}
