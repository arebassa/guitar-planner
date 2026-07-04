import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { SelectButton } from 'primeng/selectbutton'
import { Message } from 'primeng/message'
import { Tooltip } from 'primeng/tooltip'
import { Renderer, Stave, StaveNote, Voice, Formatter, Beam, Accidental } from 'vexflow'
import { ScaleFingeringDiagramComponent } from '../library/scale-fingering-diagram.component'
import { MetronomeService } from '../shared/metronome.service'
import { calculateKeySignature } from './key-signature-calculator'
import {
  DURATION_BEATS,
  type NoteEvent,
  type NoteDuration,
  type SightReadingPayload,
  type NoteRangeEntry,
} from '../../domain/sight-reading'
import type { Scale, ScaleDisplayMode } from '../../domain/scale'
import type { SuccessCriterionPayload } from '../../domain/practice'

// Standard EADGBE tuning — open pitch (chromatic index, octave) per string number.
const OPEN: Record<number, { idx: number; oct: number }> = {
  1: { idx: 4, oct: 4 }, // E4
  2: { idx: 11, oct: 3 }, // B3
  3: { idx: 7, oct: 3 }, // G3
  4: { idx: 2, oct: 3 }, // D3
  5: { idx: 9, oct: 2 }, // A2
  6: { idx: 4, oct: 2 }, // E2
}
const CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const VEX_DUR: Record<NoteDuration, string> = {
  half: 'h',
  quarter: 'q',
  eighth: '8',
  sixteenth: '16',
}
const BEATS_PER_BAR: Record<string, number> = { '4/4': 4, '3/4': 3, '2/4': 2 }

/** MIDI number of a written pitch like 'C4' (C4 = 60). */
function pitchToMidi(pitch: string): number {
  const m = /^([A-G]#?)(\d)$/.exec(pitch)
  if (!m) return -1
  return (parseInt(m[2], 10) + 1) * 12 + CHROMATIC.indexOf(m[1])
}
function midiToPitch(midi: number): string {
  return CHROMATIC[midi % 12] + (Math.floor(midi / 12) - 1)
}
/** Written pitch of a fingering position (guitar is written an octave above sounding). */
function positionToWrittenPitch(str: number, fret: number): string {
  const open = OPEN[str] ?? OPEN[1]
  const soundingMidi = (open.oct + 1) * 12 + open.idx + fret
  return midiToPitch(soundingMidi + 12)
}
function toVexKey(pitch: string): string {
  const m = /^([A-G])(#?)(\d)$/.exec(pitch)
  if (!m) return 'b/4'
  return `${m[1].toLowerCase()}${m[2]}/${m[3]}`
}

@Component({
  selector: 'app-sight-reading-execution',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    Button,
    SelectButton,
    Message,
    Tooltip,
    ScaleFingeringDiagramComponent,
  ],
  styles: [
    `
      .sr-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .prep-screen,
      .rating-screen {
        display: flex;
        flex-direction: column;
        gap: 20px;
        max-width: 480px;
        margin: 0 auto;
        padding: 24px 16px;
        width: 100%;
      }
      .prep-title {
        font-size: var(--text-xl);
        font-weight: 700;
        color: var(--text-color);
        margin: 0 0 6px;
      }
      .prep-subtitle {
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .prep-field-label {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
        text-transform: uppercase;
        letter-spacing: 0.06em;
        margin-bottom: 8px;
        display: block;
      }
      .range-options {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .range-option {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        background: transparent;
        color: var(--text-color);
        font-size: var(--text-base);
        cursor: pointer;
        text-align: left;
      }
      .range-option--active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 8%, transparent);
        color: var(--primary-color);
      }
      .range-option__name {
        flex: 1;
        font-weight: 500;
      }
      .range-option__badge {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
      }
      .prep-start-btn {
        width: 100%;
      }
      .reading-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 16px;
        border-bottom: 1px solid var(--surface-border);
        flex-shrink: 0;
        flex-wrap: wrap;
        gap: 8px;
      }
      .reading-header__left,
      .reading-header__right {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .bar-counter {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color);
        font-family: var(--font-mono, monospace);
      }
      .bpm-display {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: var(--text-sm);
        color: var(--text-color-secondary);
      }
      .staff-container {
        flex: 1;
        overflow: auto;
        padding: 16px;
        min-height: 200px;
        background: #fff;
      }
      .fretboard-section {
        border-top: 1px solid var(--surface-border);
        padding: 16px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
      }
      .fretboard-diagram {
        max-width: 360px;
        width: 100%;
      }
      .finish-cta {
        padding: 16px;
        border-top: 1px solid var(--surface-border);
        flex-shrink: 0;
      }
      .session-summary {
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .summary-row {
        display: flex;
        justify-content: space-between;
        font-size: var(--text-sm);
      }
      .summary-label {
        color: var(--text-color-secondary);
      }
      .summary-value {
        font-weight: 600;
        color: var(--text-color);
      }
      .criterion-panel {
        padding: 12px 16px;
        background: var(--surface-card);
        border: 1px solid var(--surface-border);
        border-radius: 8px;
        font-size: var(--text-sm);
        color: var(--text-color);
      }
      .rating-actions {
        display: flex;
        gap: 12px;
        justify-content: center;
      }
      .w-full {
        width: 100%;
      }
      @media (max-width: 479px) {
        .reading-header {
          flex-direction: column;
          align-items: flex-start;
        }
        .rating-actions {
          flex-direction: column;
        }
      }
    `,
  ],
  template: `
    <div class="sr-execution">
      @if (phase() === 'preparation') {
        <div class="prep-screen">
          <div>
            <h2 class="prep-title">{{ scale.name }}</h2>
            <p class="prep-subtitle">
              {{ activeFingering()?.label }} · {{ payload.timeSignature }} · {{ payload.barCount }}
              {{ 'sight_reading.execution.bars' | translate }} · {{ effectiveBpm }} bpm
            </p>
          </div>
          <div>
            <label class="prep-field-label">{{
              'sight_reading.execution.select_range' | translate
            }}</label>
            <div class="range-options">
              @for (range of payload.noteRanges; track $index; let i = $index) {
                <button
                  class="range-option"
                  [class.range-option--active]="activeRangeIndex() === i"
                  (click)="activeRangeIndex.set(i)"
                >
                  <span class="range-option__name">{{ rangeDisplayName(range) }}</span>
                  @if (i === 0) {
                    <span class="range-option__badge">{{
                      'sight_reading.execution.default_badge' | translate
                    }}</span>
                  }
                </button>
              }
            </div>
          </div>
          <p-button
            severity="primary"
            styleClass="prep-start-btn"
            icon="pi pi-play"
            [label]="'sight_reading.execution.start' | translate"
            (onClick)="startReading()"
          />
        </div>
      } @else if (phase() === 'reading') {
        <div class="reading-header">
          <div class="reading-header__left">
            <span class="bar-counter">
              @if (!isFinished()) {
                {{
                  'sight_reading.execution.bar_counter'
                    | translate: { current: currentBarDisplay(), total: payload.barCount }
                }}
              } @else {
                {{ 'sight_reading.execution.finished' | translate }}
              }
            </span>
          </div>
          <div class="bpm-display">
            <i class="pi pi-wave-pulse"></i>
            <span>{{ effectiveBpm }} bpm</span>
          </div>
          <div class="reading-header__right">
            <p-button
              [text]="true"
              severity="secondary"
              [icon]="showFretboard() ? 'pi pi-eye-slash' : 'pi pi-eye'"
              [pTooltip]="
                (showFretboard()
                  ? 'sight_reading.execution.hide_fretboard'
                  : 'sight_reading.execution.show_fretboard'
                ) | translate
              "
              tooltipPosition="bottom"
              (onClick)="showFretboard.update((v) => !v)"
            />
            <p-button
              [text]="true"
              severity="secondary"
              [icon]="paused() ? 'pi pi-play' : 'pi pi-pause'"
              [pTooltip]="
                (paused() ? 'sight_reading.execution.resume' : 'sight_reading.execution.pause')
                  | translate
              "
              tooltipPosition="bottom"
              (onClick)="togglePause()"
            />
            <p-button
              [text]="true"
              severity="secondary"
              icon="pi pi-stop-circle"
              [pTooltip]="'sight_reading.execution.finish_early' | translate"
              tooltipPosition="bottom"
              (onClick)="finishReading()"
            />
          </div>
        </div>

        @if (emptyRange()) {
          <div style="padding:24px 16px; max-width:480px; margin:0 auto; width:100%">
            <p-message
              severity="warn"
              [text]="'sight_reading.execution.empty_range' | translate"
              styleClass="w-full"
            />
            <div style="margin-top: 12px">
              <p-button
                severity="secondary"
                styleClass="w-full"
                [label]="'sight_reading.execution.start' | translate"
                (onClick)="phase.set('preparation')"
              />
            </div>
          </div>
        } @else {
          <div #staffContainer class="staff-container"></div>

          @if (showFretboard() && activeFingering(); as fing) {
            <div class="fretboard-section">
              <p-selectbutton
                [options]="displayModeOptions"
                [ngModel]="fretboardDisplayMode()"
                (onChange)="fretboardDisplayMode.set($event.value)"
                optionLabel="label"
                optionValue="value"
                [allowEmpty]="false"
              />
              <div class="fretboard-diagram">
                <app-scale-fingering-diagram
                  [fingering]="fing"
                  [root]="$any(scale.root)"
                  [scaleType]="scale.scaleType"
                  [displayMode]="fretboardDisplayMode()"
                />
              </div>
            </div>
          }

          @if (isFinished()) {
            <div class="finish-cta">
              <p-button
                severity="primary"
                styleClass="w-full"
                [label]="'sight_reading.execution.go_to_rating' | translate"
                (onClick)="phase.set('rating')"
              />
            </div>
          }
        }
      } @else if (phase() === 'rating') {
        <div class="rating-screen">
          <div class="session-summary">
            <div class="summary-row">
              <span class="summary-label">{{
                'sight_reading.execution.summary.bars_completed' | translate
              }}</span>
              <span class="summary-value">{{ payload.barCount }}</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">{{
                'sight_reading.execution.summary.range_used' | translate
              }}</span>
              <span class="summary-value">{{
                rangeDisplayName(payload.noteRanges[activeRangeIndex()])
              }}</span>
            </div>
          </div>

          <div class="criterion-panel">
            @if (successCriterion.type === 'free' && successCriterion.content) {
              <span class="rich-text" [innerHTML]="successCriterion.content"></span>
            } @else {
              <span>{{ criterionDescription() }}</span>
            }
          </div>

          <div class="rating-actions">
            <p-button
              severity="danger"
              icon="pi pi-times"
              [label]="'sight_reading.execution.not_met' | translate"
              (onClick)="emitResult(false)"
            />
            <p-button
              severity="success"
              icon="pi pi-check"
              [label]="'sight_reading.execution.met' | translate"
              (onClick)="emitResult(true)"
            />
          </div>
        </div>
      }
    </div>
  `,
})
export class SightReadingExecutionComponent implements OnInit, OnDestroy {
  @Input({ required: true }) payload!: SightReadingPayload
  @Input({ required: true }) scale!: Scale
  @Input({ required: true }) successCriterion!: SuccessCriterionPayload
  @Input() bpm: number | null = null
  @Output() readonly criterionResult = new EventEmitter<{ met: boolean }>()

  @ViewChild('staffContainer') private staffContainer?: ElementRef<HTMLDivElement>

  private readonly metronome = inject(MetronomeService)

  readonly phase = signal<'preparation' | 'reading' | 'rating'>('preparation')
  readonly activeRangeIndex = signal(0)
  readonly generatedSequence = signal<NoteEvent[]>([])
  readonly currentNoteIndex = signal(0)
  readonly showFretboard = signal(false)
  readonly fretboardDisplayMode = signal<ScaleDisplayMode>('note')
  readonly paused = signal(false)
  readonly emptyRange = signal(false)

  readonly displayModeOptions = [
    { value: 'empty', label: 'Vacío' },
    { value: 'note', label: 'Nota' },
    { value: 'interval', label: 'Grado' },
    { value: 'finger', label: 'Dedo' },
  ]

  readonly isFinished = computed(
    () =>
      this.currentNoteIndex() >= this.generatedSequence().length &&
      this.generatedSequence().length > 0,
  )
  readonly currentBarDisplay = computed(
    () => (this.generatedSequence()[this.currentNoteIndex()]?.barIndex ?? 0) + 1,
  )
  readonly activeFingering = computed(
    () => this.scale.fingerings.find((f) => f.id === this.payload.scaleFingerId) ?? null,
  )

  private prevNoteEl: Element | null = null

  get effectiveBpm(): number {
    return this.bpm && this.bpm > 0 ? this.bpm : 60
  }

  ngOnInit(): void {
    if (!this.payload.showPreparationScreen) {
      this.startReading()
    }
  }

  ngOnDestroy(): void {
    this.metronome.stop()
  }

  rangeDisplayName(range: NoteRangeEntry): string {
    return range.name?.trim() ? range.name : `${range.from}–${range.to}`
  }

  startReading(): void {
    const seq = this.generateSequence()
    if (seq.length === 0) {
      this.emptyRange.set(true)
      this.phase.set('reading')
      return
    }
    this.emptyRange.set(false)
    this.generatedSequence.set(seq)
    this.currentNoteIndex.set(0)
    this.paused.set(false)
    this.phase.set('reading')
    setTimeout(() => {
      this.renderStaff()
      this.metronome.start(
        this.effectiveBpm,
        seq,
        (i) => this.onAdvance(i),
        () => this.onComplete(),
      )
    }, 0)
  }

  private onAdvance(index: number): void {
    this.currentNoteIndex.set(index)
    this.highlightNote(index)
  }

  private onComplete(): void {
    this.currentNoteIndex.set(this.generatedSequence().length)
    this.phase.set('rating')
  }

  togglePause(): void {
    if (this.paused()) {
      this.metronome.resume()
      this.paused.set(false)
    } else {
      this.metronome.pause()
      this.paused.set(true)
    }
  }

  finishReading(): void {
    this.metronome.stop()
    this.phase.set('rating')
  }

  emitResult(met: boolean): void {
    this.criterionResult.emit({ met })
  }

  criterionDescription(): string {
    const c = this.successCriterion
    if (c.type === 'repetitions') return `Objetivo: ${c.count ?? ''} repeticiones`
    if (c.type === 'consecutive_repetitions') return `Objetivo: ${c.count ?? ''} seguidas`
    if (c.type === 'bpm_target') return `Objetivo: ${c.bpm ?? ''} bpm`
    return 'Valora tu lectura'
  }

  // ── Sequence generation ──────────────────────────────────────────────

  private generateSequence(): NoteEvent[] {
    const fingering = this.activeFingering()
    if (!fingering) return []
    const range = this.payload.noteRanges[this.activeRangeIndex()]
    const fromMidi = pitchToMidi(range.from)
    const toMidi = pitchToMidi(range.to)

    const pool = [
      ...new Set(fingering.positions.map((p) => positionToWrittenPitch(p.string, p.fret))),
    ]
      .filter((pitch) => {
        const m = pitchToMidi(pitch)
        return m >= fromMidi && m <= toMidi
      })
      .sort((a, b) => pitchToMidi(a) - pitchToMidi(b))

    if (pool.length === 0) return []

    const beatsPerBar = BEATS_PER_BAR[this.payload.timeSignature] ?? 4
    const figures = (['half', 'quarter', 'eighth', 'sixteenth'] as NoteDuration[]).filter(
      (f) => this.payload.noteFigures[f],
    )
    if (figures.length === 0) figures.push('quarter')

    const seq: NoteEvent[] = []
    let poolIdx = Math.floor(pool.length / 2)

    for (let bar = 0; bar < this.payload.barCount; bar++) {
      let remaining = beatsPerBar
      let guard = 0
      while (remaining > 1e-6 && guard++ < 64) {
        const candidates = figures.filter((f) => DURATION_BEATS[f] <= remaining + 1e-6)
        if (candidates.length === 0) break
        const dur = candidates[Math.floor(Math.random() * candidates.length)]
        const isRest = this.payload.includeRests && Math.random() < 0.15
        let pitch: string | null = null
        if (!isRest) {
          poolIdx = this.nextPoolIndex(poolIdx, pool.length)
          pitch = pool[poolIdx]
        }
        seq.push({ pitch, duration: dur, barIndex: bar })
        remaining -= DURATION_BEATS[dur]
      }
    }
    return seq
  }

  private nextPoolIndex(current: number, length: number): number {
    if (length <= 1) return 0
    let delta: number
    switch (this.payload.melodicContour) {
      case 'stepwise':
        delta = [-1, 0, 1][Math.floor(Math.random() * 3)]
        break
      case 'random':
        return Math.floor(Math.random() * length)
      default: {
        const roll = Math.random()
        delta =
          roll < 0.7
            ? [-1, 1][Math.floor(Math.random() * 2)]
            : roll < 0.9
              ? [-2, 2][Math.floor(Math.random() * 2)]
              : [-3, 3][Math.floor(Math.random() * 2)]
      }
    }
    return Math.max(0, Math.min(length - 1, current + delta))
  }

  // ── VexFlow rendering ────────────────────────────────────────────────

  private renderStaff(): void {
    const div = this.staffContainer?.nativeElement
    if (!div) return
    div.innerHTML = ''

    const seq = this.generatedSequence()
    const beatsPerBar = BEATS_PER_BAR[this.payload.timeSignature] ?? 4
    const keySig = calculateKeySignature(this.scale.root, this.scale.scaleType.intervals) ?? 'C'

    // Group notes by bar.
    const bars: NoteEvent[][] = []
    for (const ev of seq) {
      ;(bars[ev.barIndex] ??= []).push(ev)
    }

    const barWidth = 260
    const containerWidth = div.clientWidth || 700
    const barsPerLine = Math.max(1, Math.floor((containerWidth - 20) / barWidth))
    const lineHeight = 130

    const renderer = new Renderer(div, Renderer.Backends.SVG)
    const lineCount = Math.ceil(bars.length / barsPerLine)
    renderer.resize(barsPerLine * barWidth + 20, lineCount * lineHeight + 20)
    const ctx = renderer.getContext()

    // Build all voices first so accidentals apply consistently.
    const built = bars.map((barNotes) => {
      const notes = barNotes.map((ev) => {
        const dur = VEX_DUR[ev.duration] + (ev.pitch ? '' : 'r')
        return new StaveNote({ keys: [ev.pitch ? toVexKey(ev.pitch) : 'b/4'], duration: dur })
      })
      const voice = new Voice({ numBeats: beatsPerBar, beatValue: 4 })
      voice.setStrict(false)
      voice.addTickables(notes)
      return { notes, voice }
    })

    try {
      Accidental.applyAccidentals(
        built.map((b) => b.voice),
        keySig,
      )
    } catch {
      /* fall back to no auto-accidentals */
    }

    let globalIdx = 0
    built.forEach(({ notes, voice }, barIdx) => {
      const lineIdx = Math.floor(barIdx / barsPerLine)
      const colIdx = barIdx % barsPerLine
      const x = 10 + colIdx * barWidth
      const y = 10 + lineIdx * lineHeight
      const stave = new Stave(x, y, barWidth)
      if (colIdx === 0) {
        stave.addClef('treble').addTimeSignature(this.payload.timeSignature)
        if (keySig !== 'C') stave.addKeySignature(keySig)
      }
      stave.setContext(ctx).draw()

      const beams = Beam.generateBeams(notes)
      new Formatter().joinVoices([voice]).format([voice], barWidth - 45)
      voice.draw(ctx, stave)
      beams.forEach((b) => b.setContext(ctx).draw())

      for (const n of notes) {
        const el = n.getSVGElement?.()
        if (el) {
          el.setAttribute('data-note-index', String(globalIdx))
          el.setAttribute('data-line-index', String(lineIdx))
        }
        globalIdx++
      }
    })
  }

  private highlightNote(index: number): void {
    const div = this.staffContainer?.nativeElement
    if (!div) return
    if (this.prevNoteEl) this.setNoteColor(this.prevNoteEl, null)
    const el = div.querySelector(`[data-note-index="${index}"]`)
    if (el) {
      this.setNoteColor(el, 'var(--primary-color)')
      this.prevNoteEl = el
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }

  private setNoteColor(el: Element, color: string | null): void {
    el.querySelectorAll('path, rect, text').forEach((c) => {
      if (color) c.setAttribute('fill', color)
      else c.removeAttribute('fill')
    })
  }
}
