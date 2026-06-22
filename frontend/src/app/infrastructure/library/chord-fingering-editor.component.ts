import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
  inject,
  signal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { FloatLabel } from 'primeng/floatlabel'
import { InputText } from 'primeng/inputtext'
import { InputNumber } from 'primeng/inputnumber'
import { Button } from 'primeng/button'
import type { StringState, BarreData, ChordFingeringData } from '../../domain/chord-fingering'

export function createChordFingeringFormControls() {
  return {
    label: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    startFret: new FormControl(1, { validators: [Validators.required], nonNullable: true }),
    strings: new FormControl<StringState[]>(
      Array.from({ length: 6 }, () => ({ type: 'open' as const })),
      { nonNullable: true },
    ),
    barre: new FormControl<BarreData | null>(null),
  }
}

export function extractChordFingeringData(
  form: FormGroup<ReturnType<typeof createChordFingeringFormControls>>,
): ChordFingeringData {
  const v = form.getRawValue()
  return {
    version: 1,
    startFret: v.startFret,
    strings: v.strings,
    barre: v.barre,
  }
}

const FRET_ROWS = 5

@Component({
  selector: 'app-chord-fingering-editor',
  standalone: true,
  imports: [ReactiveFormsModule, TranslatePipe, FloatLabel, InputText, InputNumber, Button],
  styles: [
    `
      .editor-wrap {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .grid-section {
        display: flex;
        gap: 24px;
        align-items: flex-start;
        flex-wrap: wrap;
      }
      .grid-container {
        display: flex;
        flex-direction: column;
        gap: 0;
        user-select: none;
      }
      .grid-row {
        display: grid;
        grid-template-columns: repeat(6, 44px);
        gap: 2px;
      }
      .grid-row--header {
        margin-bottom: 4px;
      }
      .grid-row--fret {
        border-top: 1px solid var(--surface-border);
      }
      .grid-row--fret:first-of-type {
        border-top: 3px solid var(--text-color);
      }
      .cell {
        width: 44px;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        border-radius: 4px;
        font-size: 1rem;
        font-weight: 700;
        transition: background 0.1s;
        border: none;
        background: transparent;
        font-family: inherit;
      }
      .cell:hover {
        background: var(--surface-hover);
      }
      .cell--open {
        color: var(--primary-color);
      }
      .cell--muted {
        color: var(--red-500, #ef4444);
      }
      .cell--pressed {
        background: var(--primary-color);
        color: #fff;
        border-radius: 50%;
      }
      .cell--barre {
        background: color-mix(in srgb, var(--primary-color) 30%, transparent);
        border-radius: 0;
      }
      .fret-label {
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        width: 20px;
        text-align: right;
        line-height: 44px;
      }
      .fret-row-wrap {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .start-fret-row {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .start-fret-row label {
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--text-color-secondary);
        white-space: nowrap;
      }
      .preview-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      .preview-wrap label {
        font-size: 0.8rem;
        color: var(--text-color-secondary);
      }
      .preview-diagram {
        width: 160px;
      }
      .barre-info {
        font-size: 0.8rem;
        color: var(--text-color-secondary);
        display: flex;
        align-items: center;
        gap: 8px;
      }
    `,
  ],
  template: `
    <div class="editor-wrap">
      <p-floatlabel>
        <input
          pInputText
          id="field-fingering-label"
          [formControl]="form.controls.label"
          (blur)="touched.emit()"
          style="width: 100%"
        />
        <label for="field-fingering-label">{{ 'library.chord.fingering.label' | translate }}</label>
      </p-floatlabel>

      <div class="grid-section">
        <div class="grid-container">
          <!-- Header row: open / muted toggles -->
          <div class="grid-row grid-row--header">
            @for (s of strings(); track $index) {
              <button
                type="button"
                class="cell"
                [class.cell--open]="s.type === 'open'"
                [class.cell--muted]="s.type === 'muted'"
                (click)="toggleHeader($index)"
                [title]="'library.chord.fingering.toggle_header' | translate"
              >
                {{ s.type === 'open' ? '○' : s.type === 'muted' ? '✕' : '·' }}
              </button>
            }
          </div>

          <!-- Fret rows -->
          @for (row of fretRows(); track row) {
            <div class="fret-row-wrap">
              <span class="fret-label">{{ row }}</span>
              <div class="grid-row grid-row--fret">
                @for (s of strings(); track $index; let si = $index) {
                  <button
                    type="button"
                    class="cell"
                    [class.cell--pressed]="s.type === 'fret' && s.fret === row"
                    [class.cell--barre]="isBarreCell(si, row)"
                    (click)="toggleFretCell(si, row)"
                    (dblclick)="setBarreRow(row)"
                    [title]="'library.chord.fingering.toggle_fret' | translate"
                  >
                    {{ s.type === 'fret' && s.fret === row ? '●' : '' }}
                  </button>
                }
              </div>
            </div>
          }

          <!-- startFret control -->
          <div class="start-fret-row" style="margin-top: 8px">
            <label for="field-start-fret">{{
              'library.chord.fingering.start_fret' | translate
            }}</label>
            <p-inputnumber
              id="field-start-fret"
              [formControl]="form.controls.startFret"
              [min]="1"
              [max]="17"
              [showButtons]="true"
              [step]="1"
            />
          </div>

          @if (barre()) {
            <div class="barre-info">
              <span>{{ 'library.chord.fingering.barre_at' | translate }} {{ barre()!.fret }}</span>
              <p-button
                [text]="true"
                severity="secondary"
                size="small"
                icon="pi pi-times"
                (onClick)="clearBarre()"
              />
            </div>
          }
        </div>

        <!-- svguitar preview -->
        <div class="preview-wrap">
          <label>{{ 'library.chord.fingering.preview' | translate }}</label>
          <div class="preview-diagram" #diagram></div>
        </div>
      </div>
    </div>
  `,
})
export class ChordFingeringEditorComponent implements OnInit, AfterViewInit {
  @Input({ required: true }) form!: FormGroup<ReturnType<typeof createChordFingeringFormControls>>
  @Output() touched = new EventEmitter<void>()
  @ViewChild('diagram') diagramRef!: ElementRef<HTMLDivElement>

  private readonly destroyRef = inject(DestroyRef)

  readonly strings = signal<StringState[]>(
    Array.from({ length: 6 }, () => ({ type: 'open' as const })),
  )
  readonly barre = signal<BarreData | null>(null)

  fretRows(): number[] {
    const start = this.form.controls.startFret.value ?? 1
    return Array.from({ length: FRET_ROWS }, (_, i) => start + i)
  }

  isBarreCell(stringIndex: number, fret: number): boolean {
    const b = this.barre()
    if (!b || b.fret !== fret) return false
    const sn = stringIndex + 1
    return sn >= b.fromString && sn <= b.toString
  }

  ngOnInit(): void {
    const initialStrings = this.form.controls.strings.value
    if (initialStrings?.length === 6) this.strings.set([...initialStrings])
    this.barre.set(this.form.controls.barre.value)
  }

  ngAfterViewInit(): void {
    this.renderDiagram()
    // Re-render when startFret changes (other changes call renderDiagram directly)
    this.form.controls.startFret.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.renderDiagram())
  }

  toggleHeader(stringIndex: number): void {
    const current = this.strings()[stringIndex]
    const updated = [...this.strings()]
    if (current.type === 'fret') {
      updated[stringIndex] = { type: 'open' }
    } else if (current.type === 'open') {
      updated[stringIndex] = { type: 'muted' }
    } else {
      updated[stringIndex] = { type: 'open' }
    }
    this.strings.set(updated)
    this.form.controls.strings.setValue(updated)
    this.touched.emit()
    this.renderDiagram()
  }

  toggleFretCell(stringIndex: number, fret: number): void {
    const current = this.strings()[stringIndex]
    const updated = [...this.strings()]
    if (current.type === 'fret' && current.fret === fret) {
      updated[stringIndex] = { type: 'open' }
    } else {
      updated[stringIndex] = { type: 'fret', fret }
    }
    this.strings.set(updated)
    this.form.controls.strings.setValue(updated)
    this.touched.emit()
    this.renderDiagram()
  }

  setBarreRow(fret: number): void {
    const strings = this.strings()
    const occupied = strings
      .map((s, i) => (s.type === 'fret' && s.fret === fret ? i + 1 : null))
      .filter((v): v is number => v !== null)
    // svguitar: fromString = low-E side (higher number), toString = high-e side (lower number)
    const fromString = occupied.length ? Math.max(...occupied) : 6
    const toString = occupied.length ? Math.min(...occupied) : 1
    const newBarre: BarreData = { fret, fromString, toString }
    this.barre.set(newBarre)
    this.form.controls.barre.setValue(newBarre)
    this.touched.emit()
    this.renderDiagram()
  }

  clearBarre(): void {
    this.barre.set(null)
    this.form.controls.barre.setValue(null)
    this.touched.emit()
    this.renderDiagram()
  }

  private renderDiagram(): void {
    // Capture values synchronously before async import
    const strings = this.strings()
    const barre = this.barre()
    const startFret = this.form.controls.startFret.value ?? 1

    if (!this.diagramRef?.nativeElement) return

    void import('svguitar').then(({ SVGuitarChord, OPEN, SILENT }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const fingers: any[] = strings.map((s, i) => {
        const sn = i + 1
        if (s.type === 'fret') return [sn, s.fret - startFret + 1]
        if (s.type === 'open') return [sn, OPEN]
        return [sn, SILENT]
      })

      const barres = barre
        ? [
            {
              fret: barre.fret - startFret + 1,
              fromString: barre.fromString,
              toString: barre.toString,
            },
          ]
        : []

      const el = this.diagramRef.nativeElement
      el.innerHTML = ''
      new SVGuitarChord(el)
        .chord({ fingers, barres })
        .configure({ strings: 6, frets: FRET_ROWS, position: startFret })
        .draw()
    })
  }
}
