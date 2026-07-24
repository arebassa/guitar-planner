import {
  AfterViewInit,
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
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
import { Select } from 'primeng/select'
import type {
  StringState,
  BarreData,
  ChordFingeringData,
  CagedShapeLetter,
} from '../../domain/chord-fingering'
import { ChordDiagramComponent } from './chord-diagram.component'

export const CAGED_SHAPE_OPTIONS: { label: string; value: CagedShapeLetter }[] = [
  { label: 'C', value: 'C' },
  { label: 'A', value: 'A' },
  { label: 'G', value: 'G' },
  { label: 'E', value: 'E' },
  { label: 'D', value: 'D' },
]

export function createChordFingeringFormControls() {
  return {
    label: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    startFret: new FormControl(1, { validators: [Validators.required], nonNullable: true }),
    strings: new FormControl<StringState[]>(
      Array.from({ length: 6 }, () => ({ type: 'open' as const })),
      { nonNullable: true },
    ),
    barre: new FormControl<BarreData | null>(null),
    cagedShape: new FormControl<CagedShapeLetter | null>(null),
  }
}

export function extractChordFingeringData(
  form: FormGroup<ReturnType<typeof createChordFingeringFormControls>>,
): ChordFingeringData {
  const v = form.getRawValue()
  return { version: 1, startFret: v.startFret, strings: v.strings, barre: v.barre }
}

// SVG fretboard layout constants
const ML = 28 // margin left (fret number labels)
const MT = 46 // margin top (open/muted symbols)
const SS = 44 // string spacing
const FS = 50 // fret spacing
const NR = 12 // note circle radius
const FRET_ROWS = 5
const SVG_W = ML + 5 * SS + 20
const SVG_H = MT + FRET_ROWS * FS + 12

@Component({
  selector: 'app-chord-fingering-editor',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    FloatLabel,
    InputText,
    InputNumber,
    Button,
    Select,
    ChordDiagramComponent,
  ],
  styles: [
    `
      .editor-wrap {
        display: flex;
        flex-direction: column;
        gap: 20px;
      }
      .fretboard-section {
        display: flex;
        gap: 32px;
        align-items: flex-start;
        flex-wrap: wrap;
      }
      .fretboard-wrap {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .fretboard-svg {
        display: block;
        overflow: visible;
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
      .barre-info {
        font-size: 0.8rem;
        color: var(--text-color-secondary);
        display: flex;
        align-items: center;
        gap: 6px;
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
      .hint {
        font-size: 0.75rem;
        color: var(--text-color-secondary);
        opacity: 0.7;
        max-width: ${SVG_W}px;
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

      <div class="field">
        <label for="field-caged-shape">{{
          'library.chord.fingering.caged_shape' | translate
        }}</label>
        <p-select
          id="field-caged-shape"
          [formControl]="form.controls.cagedShape"
          [options]="cagedShapeOptions"
          optionLabel="label"
          optionValue="value"
          [showClear]="true"
          [placeholder]="'library.chord.fingering.caged_shape_placeholder' | translate"
          styleClass="w-full"
          (onChange)="touched.emit()"
          (onClear)="touched.emit()"
        />
      </div>

      <div class="fretboard-section">
        <div class="fretboard-wrap">
          <!-- Interactive SVG fretboard -->
          <svg
            [attr.viewBox]="'0 0 ' + svgW + ' ' + svgH"
            [attr.width]="svgW"
            [attr.height]="svgH"
            class="fretboard-svg"
            style="user-select: none"
          >
            <!-- String lines -->
            @for (k of cols; track k) {
              <line
                [attr.x1]="colX(k)"
                [attr.y1]="mt"
                [attr.x2]="colX(k)"
                [attr.y2]="svgH - 12"
                stroke="currentColor"
                stroke-width="1"
                opacity="0.35"
              />
            }

            <!-- Nut -->
            <line
              [attr.x1]="colX(0)"
              [attr.y1]="mt"
              [attr.x2]="colX(5)"
              [attr.y2]="mt"
              stroke="currentColor"
              [attr.stroke-width]="startFretVal() <= 1 ? 5 : 1.5"
            />

            <!-- Fret lines -->
            @for (r of fretNums; track r) {
              <line
                [attr.x1]="colX(0)"
                [attr.y1]="fretY(r)"
                [attr.x2]="colX(5)"
                [attr.y2]="fretY(r)"
                stroke="currentColor"
                stroke-width="1"
                opacity="0.25"
              />
            }

            <!-- Fret number labels -->
            @for (r of fretNums; track r) {
              @let absFret = startFretVal() + r - 1;
              @let isBarreRow = barre()?.fret === absFret;
              <text
                [attr.x]="ml - 8"
                [attr.y]="cellCY(r)"
                text-anchor="end"
                dominant-baseline="middle"
                font-size="11"
                [attr.fill]="isBarreRow ? 'var(--primary-color)' : 'currentColor'"
                [attr.font-weight]="isBarreRow ? '700' : '400'"
                opacity="0.6"
              >
                {{ absFret }}
              </text>
            }

            <!-- Barre bar -->
            @if (barre() && barreRow() !== null) {
              <rect
                [attr.x]="barreX1()"
                [attr.y]="cellCY(barreRow()!) - nr"
                [attr.width]="barreX2() - barreX1()"
                [attr.height]="nr * 2"
                [attr.rx]="nr"
                fill="currentColor"
                opacity="0.85"
              />
            }

            <!-- Pressed note circles (suppressed when covered by the barre at the barre's own fret) -->
            @for (si of stringIdxs; track si) {
              @if (noteRow(si) !== null && !(isInBarre(si) && noteRow(si) === barreRow())) {
                <circle
                  [attr.cx]="strX(si)"
                  [attr.cy]="cellCY(noteRow(si)!)"
                  [attr.r]="nr"
                  fill="currentColor"
                />
              }
            }

            <!-- Open/muted symbols above nut -->
            @for (si of stringIdxs; track si) {
              @let sType = strings()[si].type;
              @if (sType === 'open' && !isInBarre(si)) {
                <circle
                  [attr.cx]="strX(si)"
                  [attr.cy]="mt / 2"
                  [attr.r]="nr * 0.7"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              }
              @if (sType === 'muted') {
                <text
                  [attr.x]="strX(si)"
                  [attr.y]="mt / 2"
                  text-anchor="middle"
                  dominant-baseline="middle"
                  font-size="13"
                  font-weight="600"
                >
                  ✕
                </text>
              }
              <!-- Clickable header cell -->
              <rect
                [attr.x]="strX(si) - ss / 2"
                y="2"
                [attr.width]="ss"
                [attr.height]="mt - 6"
                fill="transparent"
                style="cursor: pointer"
                (click)="toggleHeader(si)"
              />
            }

            <!-- Clickable fret cells -->
            @for (r of fretNums; track r) {
              @let absFret2 = startFretVal() + r - 1;
              @for (si of stringIdxs; track si) {
                <rect
                  [attr.x]="strX(si) - ss / 2"
                  [attr.y]="fretY(r - 1)"
                  [attr.width]="ss"
                  [attr.height]="fs"
                  fill="transparent"
                  style="cursor: pointer"
                  (click)="toggleFretCell(si, absFret2)"
                />
              }
            }

            <!-- Barre click strips — rendered last so they sit on top of fret cells -->
            @for (r of fretNums; track r) {
              @let barreAbsFret = startFretVal() + r - 1;
              <rect
                x="0"
                [attr.y]="fretY(r - 1)"
                [attr.width]="ml - 2"
                [attr.height]="fs"
                fill="transparent"
                style="cursor: pointer"
                [attr.title]="'library.chord.fingering.toggle_barre' | translate"
                (click)="toggleBarre(barreAbsFret)"
              />
            }
          </svg>

          <p class="hint">{{ 'library.chord.fingering.hint' | translate }}</p>

          <!-- Start fret control -->
          <div class="start-fret-row">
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

        <!-- svguitar preview, via the shared ChordDiagramComponent (same
             palette as everywhere else app-chord-diagram is used) -->
        <div class="preview-wrap">
          <label>{{ 'library.chord.fingering.preview' | translate }}</label>
          <div class="preview-diagram">
            <app-chord-diagram [fingeringData]="previewFingeringData()" />
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ChordFingeringEditorComponent implements OnInit, AfterViewInit {
  @Input({ required: true }) form!: FormGroup<ReturnType<typeof createChordFingeringFormControls>>
  @Output() touched = new EventEmitter<void>()

  private readonly destroyRef = inject(DestroyRef)

  readonly cagedShapeOptions = CAGED_SHAPE_OPTIONS

  readonly strings = signal<StringState[]>(
    Array.from({ length: 6 }, () => ({ type: 'open' as const })),
  )
  readonly barre = signal<BarreData | null>(null)
  readonly startFret = signal<number>(1)

  /** Fed straight into the shared ChordDiagramComponent for the "Vista
   *  previa" panel — same shape (and same palette) as what gets persisted,
   *  see extractChordFingeringData. */
  readonly previewFingeringData = computed<ChordFingeringData>(() => ({
    version: 1,
    startFret: this.startFret(),
    strings: this.strings(),
    barre: this.barre(),
  }))

  // SVG layout constants exposed to template
  readonly ml = ML
  readonly mt = MT
  readonly ss = SS
  readonly fs = FS
  readonly nr = NR
  readonly svgW = SVG_W
  readonly svgH = SVG_H
  readonly cols = [0, 1, 2, 3, 4, 5]
  readonly fretNums = [1, 2, 3, 4, 5]
  readonly stringIdxs = [0, 1, 2, 3, 4, 5]

  startFretVal(): number {
    return this.form.controls.startFret.value ?? 1
  }

  // Column x for SVG column k (0=leftmost=low E, 5=rightmost=high e)
  colX(k: number): number {
    return ML + k * SS
  }

  // X position for our model's stringIndex (0=high e → rightmost col 5)
  strX(si: number): number {
    return this.colX(5 - si)
  }

  // Y position of fret line r (0=nut, 1..5=fret lines)
  fretY(r: number): number {
    return MT + r * FS
  }

  // Y center of fret row (1-indexed)
  cellCY(row: number): number {
    return MT + (row - 0.5) * FS
  }

  // Fret row (1-5) for an absolute fret; null if outside current view
  noteRow(si: number): number | null {
    const s = this.strings()[si]
    if (s.type !== 'fret') return null
    const row = s.fret - this.startFretVal() + 1
    return row >= 1 && row <= FRET_ROWS ? row : null
  }

  // Barre rendering helpers
  barreRow(): number | null {
    const b = this.barre()
    if (!b) return null
    const row = b.fret - this.startFretVal() + 1
    return row >= 1 && row <= FRET_ROWS ? row : null
  }

  // svguitar convention: fromString=low-E side (col = 6-n), toString=high-e side
  barreX1(): number {
    const b = this.barre()
    return b ? this.colX(6 - b.fromString) : 0
  }

  barreX2(): number {
    const b = this.barre()
    return b ? this.colX(6 - b.toString) : 0
  }

  ngOnInit(): void {
    const initialStrings = this.form.controls.strings.value
    if (initialStrings?.length === 6) this.strings.set([...initialStrings])
    this.barre.set(this.form.controls.barre.value)
    this.startFret.set(this.form.controls.startFret.value ?? 1)
  }

  ngAfterViewInit(): void {
    // Keep internal signals in sync when the parent sets the form externally
    // (e.g. editorForm.setValue when opening a fingering for editing) — the
    // preview (previewFingeringData) reacts to these automatically.
    this.form.controls.startFret.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.startFret.set(value ?? 1))
    this.form.controls.strings.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        if (value && value.length === 6) this.strings.set([...value])
      })
    this.form.controls.barre.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.barre.set(value))
  }

  // True when string si (model index 0=high-e) falls within the active barre span
  isInBarre(si: number): boolean {
    const b = this.barre()
    if (!b) return false
    const stringNum = si + 1 // model: si=0 → string 1 (high e), si=5 → string 6 (low E)
    return stringNum >= b.toString && stringNum <= b.fromString
  }

  toggleHeader(si: number): void {
    const updated = [...this.strings()]
    const cur = updated[si]
    if (cur.type === 'fret') {
      updated[si] = { type: 'open' }
    } else if (cur.type === 'open') {
      updated[si] = { type: 'muted' }
    } else {
      updated[si] = { type: 'open' }
    }
    this.strings.set(updated)
    this.form.controls.strings.setValue(updated, { emitEvent: false })
    // Shrink barre at its edge when the edge string is muted
    if (this.barre()) this.recomputeBarreRange(updated, si)
    this.touched.emit()
  }

  toggleFretCell(si: number, absoluteFret: number): void {
    const updated = [...this.strings()]
    const cur = updated[si]
    if (cur.type === 'fret' && cur.fret === absoluteFret) {
      updated[si] = { type: 'open' }
    } else {
      updated[si] = { type: 'fret', fret: absoluteFret }
    }
    this.strings.set(updated)
    this.form.controls.strings.setValue(updated, { emitEvent: false })
    this.touched.emit()
  }

  toggleBarre(absoluteFret: number): void {
    // Always re-compute the barre range from the current non-muted strings.
    // Re-clicking the same fret updates the range (e.g. to include a newly
    // un-muted string). Use the ✕ button to clear the barre.
    this.setBarreRow(absoluteFret)
  }

  setBarreRow(absoluteFret: number): void {
    const strings = this.strings()
    // Barre covers all non-muted strings so muted strings stay outside the bar
    const nonMuted = strings
      .map((s, i) => (s.type !== 'muted' ? i + 1 : null))
      .filter((n): n is number => n !== null)
    // svguitar: fromString = low-E side (higher number), toString = high-e side (lower number)
    const fromString = nonMuted.length ? Math.max(...nonMuted) : 6
    const toString = nonMuted.length ? Math.min(...nonMuted) : 1
    const newBarre: BarreData = { fret: absoluteFret, fromString, toString }
    this.barre.set(newBarre)
    this.form.controls.barre.setValue(newBarre, { emitEvent: false })
    this.touched.emit()
  }

  private recomputeBarreRange(strings: StringState[], changedSi: number): void {
    const b = this.barre()
    if (!b) return
    const stringNum = changedSi + 1
    const newState = strings[changedSi].type

    // Only shrink barre range when an edge string becomes muted.
    // Open strings never re-expand the range (once a string is outside the
    // barre it stays outside until the user sets a new barre).
    if (newState !== 'muted') return

    let { fromString, toString } = b
    if (stringNum === fromString) fromString--
    else if (stringNum === toString) toString++

    if (fromString < toString) {
      this.clearBarre()
      return
    }

    const newBarre: BarreData = { ...b, fromString, toString }
    this.barre.set(newBarre)
    this.form.controls.barre.setValue(newBarre, { emitEvent: false })
  }

  clearBarre(): void {
    this.barre.set(null)
    this.form.controls.barre.setValue(null, { emitEvent: false })
    this.touched.emit()
  }
}
