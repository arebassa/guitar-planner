import {
  Component,
  Input,
  Output,
  ElementRef,
  EventEmitter,
  OnInit,
  OnDestroy,
  computed,
  inject,
  signal,
} from '@angular/core'
import { TranslatePipe, TranslateService } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Message } from 'primeng/message'
import { ProgressBar } from 'primeng/progressbar'
import { Tooltip } from 'primeng/tooltip'
import { FretboardSvgComponent, type FretboardMarker } from '../shared/fretboard-svg.component'
import { CountdownTimerService } from '../shared/countdown-timer.service'
import { BeatCursorService } from '../shared/beat-cursor.service'
import { TriadShapeDrillService } from '../../application/triad-shape-drill.service'
import { TriadShapeService } from '../../application/triad-shape.service'
import {
  resolveAbsolutePositions,
  noteAtPosition,
  intervalLabelFromRoot,
  type TriadLabelMode,
  type TriadViewScope,
} from '../../domain/triad-shape-resolution'
import {
  type TriadInversion,
  type TriadQuality,
  type TriadShape,
  type TriadStringSet,
} from '../../domain/triad-shape'
import type { ChromaticNote } from '../../domain/fretboard-drill'
import type { TriadShapeDrill } from '../../domain/triad-shape-drill'
import {
  DEFAULT_KEYBINDINGS,
  type ExecutionKeybindings,
  type GuitarProDisplayPreferences,
} from '../../domain/user-settings'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import { isShortcutBlocked } from '../shared/shortcut'

export interface TriadShapesPayloadV1 {
  version: 1
  triadShapeDrillId: string
  labelMode?: TriadLabelMode
  viewScope?: TriadViewScope
}

interface DrawnTriad {
  root: ChromaticNote
  quality: TriadQuality
  stringSet: TriadStringSet
  inversion: TriadInversion
}

const MAX_DRAW_ATTEMPTS = 50
// Ascending order (low e to low E), same convention as
// scale-fingering-diagram.component.ts / triad-shape-diagram.component.ts's
// own "show all 6 strings" ALL_STRINGS — the fretboard diagram is a stable,
// full-neck view for the whole execution (issue #520), not cropped per chord.
const ALL_STRINGS = [1, 2, 3, 4, 5, 6]

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!
}

function keyLabel(key: string): string {
  if (key === 'Space') return '␣'
  if (key === 'Enter') return '↵'
  return key.toUpperCase()
}

function matchesKey(e: KeyboardEvent, key: string): boolean {
  if (key === 'Space') return e.key === ' '
  return e.key.toLowerCase() === key.toLowerCase()
}

@Component({
  selector: 'app-triad-shapes-execution',
  standalone: true,
  imports: [TranslatePipe, Button, Message, ProgressBar, Tooltip, FretboardSvgComponent],
  providers: [CountdownTimerService, BeatCursorService],
  styles: [
    `
      .triad-shapes-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .exec-screen {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .exec-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 16px;
        border-bottom: 1px solid var(--surface-border);
        flex-shrink: 0;
      }
      .draw-counter {
        font-size: var(--text-sm);
        font-weight: 600;
        color: var(--text-color-secondary);
        font-family: var(--font-mono, monospace);
      }
      .current-triad-display {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 16px;
      }
      .triad-name {
        font-size: 72px;
        font-weight: 700;
        color: var(--text-color);
        line-height: 1;
        user-select: none;
      }
      .triad-subtitle {
        font-size: var(--text-base);
        color: var(--text-color-secondary);
      }
      .timer-section {
        padding: 0 16px 8px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        flex-shrink: 0;
      }
      .timer-label {
        font-size: var(--text-xs);
        color: var(--text-color-secondary);
        text-align: right;
      }
      .timer-bar {
        height: 4px !important;
      }
      .siguiente-section {
        padding: 12px 16px;
        display: flex;
        justify-content: center;
        flex-shrink: 0;
      }
      .fretboard-section {
        border-top: 1px solid var(--surface-border);
        padding: 16px;
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        overflow-x: auto;
      }
      .display-toggle {
        display: flex;
        gap: 0;
        border: 1px solid var(--surface-border);
        border-radius: 6px;
        overflow: hidden;
        width: fit-content;
      }
      .toggle-btn {
        padding: 5px 14px;
        font-size: 0.8rem;
        cursor: pointer;
        background: transparent;
        border: none;
        border-right: 1px solid var(--surface-border);
        color: var(--text-color-secondary);
        transition: all 0.15s;
      }
      .toggle-btn:last-child {
        border-right: none;
      }
      .toggle-btn.active {
        background: var(--primary-color);
        color: #0f172a;
        font-weight: 600;
      }
      @media (max-width: 479px) {
        .triad-name {
          font-size: 48px;
        }
        .exec-header {
          padding: 8px 12px;
        }
      }
    `,
  ],
  template: `
    <div class="triad-shapes-execution">
      @if (drillError()) {
        <p-message severity="error">
          {{ 'triad_shapes.execution.drill_load_error' | translate }}
        </p-message>
      } @else if (drill() && current()) {
        <div class="exec-screen">
          <div class="exec-header">
            <span class="draw-counter">
              {{
                'triad_shapes.execution.draw_counter' | translate: { current: cursorIndex() + 1 }
              }}
            </span>
          </div>

          <div class="current-triad-display">
            <span class="triad-name">{{ currentLabel() }}</span>
          </div>
          <span class="triad-subtitle">{{ currentSubtitle() }}</span>

          @if (drill()!.timer.mode === 'countdown') {
            <div class="timer-section">
              <p-progressbar [value]="countdownPct()" [showValue]="false" styleClass="timer-bar" />
              <span class="timer-label"
                >{{ countdownRemaining() }}
                {{ 'triad_shapes.execution.seconds_label' | translate }}</span
              >
            </div>
          }

          <div class="siguiente-section">
            <p-button
              severity="secondary"
              [label]="'triad_shapes.execution.next' | translate"
              icon="pi pi-forward"
              [disabled]="paused()"
              (onClick)="advance()"
              [pTooltip]="nextKeyHint()"
              tooltipPosition="top"
            />
          </div>

          <div class="fretboard-section">
            <div class="display-toggle">
              @for (opt of viewScopeOptions; track opt.value) {
                <button
                  class="toggle-btn"
                  [class.active]="viewScope() === opt.value"
                  (click)="viewScope.set(opt.value)"
                >
                  {{ opt.label }}
                </button>
              }
            </div>
            <div class="display-toggle">
              @for (opt of labelModeOptions; track opt.value) {
                <button
                  class="toggle-btn"
                  [class.active]="labelMode() === opt.value"
                  (click)="labelMode.set(opt.value)"
                >
                  {{ opt.label }}
                </button>
              }
            </div>
            <app-fretboard-svg
              [fretFrom]="drill()!.fretFrom"
              [fretTo]="drill()!.fretTo"
              [strings]="allStrings"
              [markers]="markers()"
              [maximized]="maximized"
            />
          </div>
        </div>
      }
    </div>
  `,
})
export class TriadShapesExecutionComponent
  implements ExerciseExecutionComponent, OnInit, OnDestroy
{
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly countdownTimerService = inject(CountdownTimerService)
  private readonly beatCursor = inject(BeatCursorService)
  private readonly drillService = inject(TriadShapeDrillService)
  private readonly shapeService = inject(TriadShapeService)
  private readonly t = inject(TranslateService)
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef)

  readonly drill = signal<TriadShapeDrill | null>(null)
  readonly shapes = signal<TriadShape[]>([])
  readonly drillError = signal(false)

  readonly sequence = signal<DrawnTriad[]>([])
  readonly cursorIndex = signal(0)
  readonly current = computed<DrawnTriad | null>(() => this.sequence()[this.cursorIndex()] ?? null)

  readonly countdownRemaining = signal(0)
  readonly countdownPct = computed(() => {
    const timer = this.drill()?.timer
    if (!timer || timer.mode !== 'countdown') return 100
    return Math.round((this.countdownRemaining() / timer.seconds) * 100)
  })

  readonly currentShape = computed<TriadShape | null>(() => {
    const c = this.current()
    if (!c) return null
    return this.shapeFor(c)
  })

  readonly currentPositions = computed<Array<{ string: number; fret: number }>>(() => {
    const shape = this.currentShape()
    const c = this.current()
    if (!shape || !c) return []
    return resolveAbsolutePositions(shape, c.root)
  })

  readonly labelMode = signal<TriadLabelMode>('note')
  readonly viewScope = signal<TriadViewScope>('current')

  readonly markers = computed<FretboardMarker[]>(() => {
    const c = this.current()
    const mode = this.labelMode()
    if (!c) return []
    const labelFor = (string: number, fret: number): string =>
      mode === 'interval'
        ? intervalLabelFromRoot(c.root, string, fret)
        : noteAtPosition(string, fret)

    if (this.viewScope() === 'current') {
      return this.currentPositions().map((p) => ({ ...p, label: labelFor(p.string, p.fret) }))
    }

    // 'sequence' mode (issue #522): overlay every chord in the current lap
    // on the fretboard at once. Every pending chord shares a single hollow/
    // muted style (no distinction between already-played and upcoming, per
    // the issue's own acceptance criteria); the active chord is drawn last
    // so it always wins on overlapping string+fret positions.
    const byKey = new Map<string, FretboardMarker>()
    for (const entry of this.sequence()) {
      const shape = this.shapeFor(entry)
      if (!shape) continue
      for (const p of resolveAbsolutePositions(shape, entry.root)) {
        const key = `${p.string}-${p.fret}`
        // Two different pending chords landing on the same position: first
        // one drawn wins — arbitrary but deterministic, and acceptable per
        // the issue (must not silently drop a marker, doesn't need to be
        // visually perfect).
        if (!byKey.has(key)) {
          byKey.set(key, {
            string: p.string,
            fret: p.fret,
            filled: false,
            color: 'var(--text-color-secondary)',
          })
        }
      }
    }
    for (const p of this.currentPositions()) {
      byKey.set(`${p.string}-${p.fret}`, { ...p, label: labelFor(p.string, p.fret) })
    }
    return Array.from(byKey.values())
  })

  readonly nextKeyHint = computed(
    () => `[ ${keyLabel(this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote)} ]`,
  )

  readonly allStrings = ALL_STRINGS
  readonly labelModeOptions: Array<{ value: TriadLabelMode; label: string }> = [
    { value: 'note', label: this.t.instant('triad_shapes.execution.label_mode_note') },
    { value: 'interval', label: this.t.instant('triad_shapes.execution.label_mode_interval') },
  ]
  readonly viewScopeOptions: Array<{ value: TriadViewScope; label: string }> = [
    { value: 'current', label: this.t.instant('triad_shapes.execution.view_scope_current') },
    { value: 'sequence', label: this.t.instant('triad_shapes.execution.view_scope_sequence') },
  ]

  // Quick Practice (ADR-0067) auto-starts the instant this component exists
  // — start() can fire synchronously before ngOnInit's own drill/shapes
  // fetch below has resolved. When that happens, defer the actual queue
  // population until the data arrives instead of dereferencing a still-null
  // drill().
  private startRequested = false

  async ngOnInit(): Promise<void> {
    document.addEventListener('keydown', this.onKeydown)
    const initialLabelMode = this.payload['labelMode']
    if (initialLabelMode === 'note' || initialLabelMode === 'interval') {
      this.labelMode.set(initialLabelMode)
    }
    const initialViewScope = this.payload['viewScope']
    if (initialViewScope === 'current' || initialViewScope === 'sequence') {
      this.viewScope.set(initialViewScope)
    }
    const id = this.payload['triadShapeDrillId'] as string | undefined
    if (!id) {
      this.drillError.set(true)
      return
    }
    try {
      // ADR-0080: a Practice carries its own settings; older ones read the library.
      const frozen = this.payload['config'] as TriadShapeDrill | undefined
      const [drill, shapes] = await Promise.all([
        frozen ?? this.drillService.getById(id),
        this.shapeService.getAll(),
      ])
      this.drill.set(drill)
      this.shapes.set(shapes)
      if (this.startRequested) {
        this.startRequested = false
        this.beginSession()
      }
    } catch {
      this.drillError.set(true)
    }
  }

  ngOnDestroy(): void {
    this.countdownTimerService.stop()
    this.beatCursor.stop()
    document.removeEventListener('keydown', this.onKeydown)
  }

  /** Own flag: in manual mode no timer is running to be asked (issue #658). */
  readonly paused = signal(false)

  start(): void {
    if (!this.drill()) {
      this.startRequested = true
      return
    }
    this.beginSession()
  }

  private beginSession(): void {
    this.paused.set(false)
    this.generateSequence()
    // The BPM cursor is a persistent, forever-ticking mechanism (loop: true)
    // that calls advance() on its own schedule — started once here, never
    // restarted by generateSequence() itself (unlike the one-shot per-chord
    // countdown), or reloops would double up overlapping cursors (same
    // convention as triad_changes' startBpmCursor(), issue #523).
    if (this.drill()!.timer.mode === 'metronome') this.startBeatCursor()
  }

  /** Draws a fresh sequenceLength-long sequence and resets the cursor to its
   *  start — called once on start() and again every time the cursor runs off
   *  the end of the current sequence (issue #518: replaces the old
   *  open-ended BATCH_SIZE pool with DegreesDrill's fixed-sequence-with-loop
   *  model), so a new lap begins with no gap. */
  private generateSequence(): void {
    this.sequence.set(Array.from({ length: this.drill()!.sequenceLength }, () => this.randomDraw()))
    this.cursorIndex.set(0)
    if (this.drill()!.timer.mode === 'countdown') this.startCountdown()
  }

  advance(): void {
    if (this.paused()) return
    if (this.countdownTimerService.isPaused()) return
    this.countdownTimerService.stop()
    if (this.cursorIndex() >= this.sequence().length - 1) {
      this.generateSequence()
    } else {
      this.cursorIndex.update((n) => n + 1)
      if (this.drill()!.timer.mode === 'countdown') this.startCountdown()
    }
  }

  finish(): void {
    this.countdownTimerService.stop()
    this.beatCursor.stop()
    this.completed.emit(null)
  }

  pause(): void {
    this.paused.set(true)
    if (this.drill()?.timer.mode === 'metronome') this.beatCursor.pause()
    else this.countdownTimerService.pause()
  }

  resume(): void {
    this.paused.set(false)
    if (this.drill()?.timer.mode === 'metronome') this.beatCursor.resume()
    else this.countdownTimerService.resume()
  }

  isPaused(): boolean {
    if (this.drill()?.timer.mode === 'metronome') return this.beatCursor.isPaused()
    return this.countdownTimerService.isPaused()
  }

  currentLabel(): string {
    const c = this.current()
    if (!c) return ''
    return `${c.root} ${this.t.instant('library.triad_shape.quality.' + c.quality)}`
  }

  currentSubtitle(): string {
    const c = this.current()
    if (!c) return ''
    return `${this.t.instant('library.triad_shape.string_set.' + c.stringSet)} · ${this.t.instant('library.triad_shape.inversion.' + c.inversion)}`
  }

  private startCountdown(): void {
    const timer = this.drill()!.timer
    if (timer.mode !== 'countdown') return
    this.countdownTimerService.start(
      timer.seconds,
      (remaining) => this.countdownRemaining.set(remaining),
      () => this.advance(),
    )
  }

  // itemCount: 1 makes the cursor fire onAdvance every beatsPerShape beats
  // forever — this component tracks its own sequence/cursorIndex in
  // advance(), the service's own index is unused, it's purely a metronome
  // tick here (same convention as triad_changes' startBpmCursor(), issue #523).
  private startBeatCursor(): void {
    this.beatCursor.start({
      bpm: this.bpm || 60,
      itemCount: 1,
      beatsPerItem: this.drill()!.beatsPerShape,
      loop: true,
      onBeat: () => {},
      onAdvance: () => this.advance(),
    })
  }

  private shapeFor(entry: DrawnTriad): TriadShape | null {
    return (
      this.shapes().find(
        (s) =>
          s.quality === entry.quality &&
          s.stringSet === entry.stringSet &&
          s.inversion === entry.inversion,
      ) ?? null
    )
  }

  private randomDraw(): DrawnTriad {
    const drill = this.drill()!
    let candidate: DrawnTriad | null = null
    for (let attempt = 0; attempt < MAX_DRAW_ATTEMPTS; attempt++) {
      const draw: DrawnTriad = {
        root: pick(drill.roots),
        quality: pick(drill.qualities),
        stringSet: pick(drill.stringSets),
        inversion: pick(drill.inversions),
      }
      candidate = draw
      const shape = this.shapes().find(
        (s) =>
          s.quality === draw.quality &&
          s.stringSet === draw.stringSet &&
          s.inversion === draw.inversion,
      )
      if (!shape) continue
      const positions = resolveAbsolutePositions(shape, draw.root)
      if (positions.every((p) => p.fret >= drill.fretFrom && p.fret <= drill.fretTo)) {
        return draw
      }
    }
    return candidate!
  }

  private readonly onKeydown = (e: KeyboardEvent): void => {
    if (isShortcutBlocked(e, this.el.nativeElement)) return
    if (this.sequence().length === 0) return
    const key = this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote
    if (matchesKey(e, key)) {
      e.preventDefault()
      this.advance()
    }
  }
}
