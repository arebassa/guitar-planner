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
import { Tooltip } from 'primeng/tooltip'
import { FretboardSvgComponent, type FretboardMarker } from '../shared/fretboard-svg.component'
import { BeatCursorService } from '../shared/beat-cursor.service'
import { TriadDrillService } from '../../application/triad-drill.service'
import { TriadShapeService } from '../../application/triad-shape.service'
import { ScaleService } from '../../application/scale.service'
import {
  resolveAbsolutePositions,
  pickClosestInversion,
  noteAtPosition,
  intervalLabelFromRoot,
  type ResolvedTriadPosition,
  type TriadLabelMode,
  type TriadViewScope,
} from '../../domain/triad-shape-resolution'
import {
  type TriadInversion,
  type TriadQuality,
  type TriadShape,
  type TriadStringSet,
} from '../../domain/triad-shape'
import { CHROMATIC_NOTES, type ChromaticNote } from '../../domain/fretboard-drill'
import { deriveScaleDegrees, type Scale } from '../../domain/scale'
import type { TriadDrill } from '../../domain/triad-drill'
import {
  DEFAULT_KEYBINDINGS,
  type ExecutionKeybindings,
  type GuitarProDisplayPreferences,
} from '../../domain/user-settings'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import { isShortcutBlocked } from '../shared/shortcut'

export interface TriadChangesPayloadV1 {
  version: 1
  triadDrillId: string
  labelMode?: TriadLabelMode
  viewScope?: TriadViewScope
}

interface DrawnDegreeTriad {
  degreeIndex: number
  root: ChromaticNote
  quality: TriadQuality
  stringSet: TriadStringSet
  inversion: TriadInversion
}

const SUPPORTED_QUALITIES: readonly TriadQuality[] = ['major', 'minor', 'diminished', 'augmented']
const ALL_INVERSIONS: readonly TriadInversion[] = ['root', 'first', 'second']
const MAX_UNIT_ATTEMPTS = 50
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
  selector: 'app-triad-changes-execution',
  standalone: true,
  imports: [TranslatePipe, Button, Message, Tooltip, FretboardSvgComponent],
  providers: [BeatCursorService],
  styles: [
    `
      .triad-changes-execution {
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
      .triad-roman {
        font-size: 28px;
        font-weight: 600;
        color: var(--text-color-secondary);
        font-family: var(--font-mono, monospace);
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
        .triad-roman {
          font-size: 20px;
        }
        .exec-header {
          padding: 8px 12px;
        }
      }
    `,
  ],
  template: `
    <div class="triad-changes-execution">
      @if (drillError()) {
        <p-message severity="error">
          {{ 'triad_changes.execution.drill_load_error' | translate }}
        </p-message>
      } @else if (drill() && current(); as c) {
        <div class="exec-screen">
          <div class="exec-header">
            <span class="draw-counter">
              {{
                'triad_changes.execution.draw_counter' | translate: { current: cursorIndex() + 1 }
              }}
            </span>
          </div>

          <div class="current-triad-display">
            <span class="triad-roman">{{ romanFor(c.degreeIndex) }}</span>
            <span class="triad-name">{{ currentLabel() }}</span>
          </div>
          <span class="triad-subtitle">{{ currentSubtitle() }}</span>

          @if (drill()!.advanceMode === 'manual') {
            <div class="siguiente-section">
              <p-button
                severity="secondary"
                [label]="'triad_changes.execution.next' | translate"
                icon="pi pi-forward"
                [disabled]="paused()"
                (onClick)="advance()"
                [pTooltip]="nextKeyHint()"
                tooltipPosition="top"
              />
            </div>
          }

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
export class TriadChangesExecutionComponent
  implements ExerciseExecutionComponent, OnInit, OnDestroy
{
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly beatCursor = inject(BeatCursorService)
  private readonly drillService = inject(TriadDrillService)
  private readonly scaleService = inject(ScaleService)
  private readonly shapeService = inject(TriadShapeService)
  private readonly t = inject(TranslateService)
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef)

  readonly drill = signal<TriadDrill | null>(null)
  readonly scale = signal<Scale | null>(null)
  readonly shapes = signal<TriadShape[]>([])
  readonly drillError = signal(false)

  private lastGeneratedEntry: DrawnDegreeTriad | null = null

  readonly sequence = signal<DrawnDegreeTriad[]>([])
  readonly cursorIndex = signal(0)
  readonly current = computed<DrawnDegreeTriad | null>(
    () => this.sequence()[this.cursorIndex()] ?? null,
  )

  readonly currentShape = computed<TriadShape | null>(() => {
    const c = this.current()
    if (!c) return null
    return (
      this.shapes().find(
        (s) =>
          s.quality === c.quality && s.stringSet === c.stringSet && s.inversion === c.inversion,
      ) ?? null
    )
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
      for (const p of this.resolveEntryPositions(entry)) {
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
    { value: 'note', label: this.t.instant('triad_changes.execution.label_mode_note') },
    { value: 'interval', label: this.t.instant('triad_changes.execution.label_mode_interval') },
  ]
  readonly viewScopeOptions: Array<{ value: TriadViewScope; label: string }> = [
    { value: 'current', label: this.t.instant('triad_changes.execution.view_scope_current') },
    { value: 'sequence', label: this.t.instant('triad_changes.execution.view_scope_sequence') },
  ]

  // Quick Practice (ADR-0067) auto-starts the instant this component exists
  // — start() can fire synchronously before ngOnInit's own drill/scale/
  // shapes fetch below has resolved. When that happens, defer the actual
  // queue population until the data arrives instead of dereferencing a
  // still-null drill()/scale().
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
    const id = this.payload['triadDrillId'] as string | undefined
    if (!id) {
      this.drillError.set(true)
      return
    }
    try {
      // ADR-0080: a Practice carries its drill; older ones read the library.
      const frozen = this.payload['config'] as TriadDrill | undefined
      const drill = frozen ?? (await this.drillService.getById(id))
      const [scale, shapes] = await Promise.all([
        this.scaleService.getById(drill.scaleId),
        this.shapeService.getAll(),
      ])
      this.drill.set(drill)
      this.scale.set(scale)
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
    this.beatCursor.stop()
    document.removeEventListener('keydown', this.onKeydown)
  }

  /** Own flag: in manual mode no timer is running to be asked (issue #658). */
  readonly paused = signal(false)

  start(): void {
    if (!this.drill() || !this.scale()) {
      this.startRequested = true
      return
    }
    this.beginSession()
  }

  private beginSession(): void {
    this.paused.set(false)
    // Only reset here, at the true start of a session — generateSequence()
    // itself must NOT reset this, since a reloop's first chord needs the
    // ending sequence's last chord as its voice-leading reference (issue
    // #519, carrying #510's 'closest' continuity across the sequence
    // boundary).
    this.lastGeneratedEntry = null
    this.generateSequence()
    // The BPM cursor is a persistent, forever-ticking mechanism (loop: true)
    // that calls advance() on its own schedule — started once here, never
    // restarted by generateSequence() itself (unlike triad_shapes' one-shot
    // per-chord countdown), or reloops would double up overlapping cursors.
    if (this.drill()!.advanceMode === 'bpm') this.startBpmCursor()
  }

  /** Draws a fresh sequence and resets the cursor to its start — called once
   *  on start() and again every time the cursor runs off the end of the
   *  current sequence (issue #519: replaces the old open-ended BATCH_SIZE
   *  pool with DegreesDrill's fixed-sequence-with-loop model). Keeps
   *  drawing/expanding degree units until the number of *chords* (not
   *  degrees drawn) reaches the drill's sequenceLength — with
   *  inversionMode: 'all_three' one degree expands to 3 chords, so the
   *  final count can overshoot the target by up to 2; with 'fixed'/'closest'
   *  each degree is exactly 1 chord, so the count lands exactly on target. */
  private generateSequence(): void {
    const target = this.drill()!.sequenceLength
    const out: DrawnDegreeTriad[] = []
    while (out.length < target) {
      const previousEntry = out.length > 0 ? out[out.length - 1]! : this.lastGeneratedEntry
      out.push(...this.randomUnit(previousEntry))
    }
    this.lastGeneratedEntry = out[out.length - 1]!
    this.sequence.set(out)
    this.cursorIndex.set(0)
  }

  advance(): void {
    if (this.paused()) return
    if (this.cursorIndex() >= this.sequence().length - 1) {
      this.generateSequence()
    } else {
      this.cursorIndex.update((n) => n + 1)
    }
  }

  finish(): void {
    this.beatCursor.stop()
    this.completed.emit(null)
  }

  pause(): void {
    this.paused.set(true)
    this.beatCursor.pause()
  }

  resume(): void {
    this.paused.set(false)
    this.beatCursor.resume()
  }

  isPaused(): boolean {
    return this.beatCursor.isPaused()
  }

  romanFor(degreeIndex: number): string {
    return deriveScaleDegrees(this.scale()!)[degreeIndex]?.roman ?? ''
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

  private startBpmCursor(): void {
    // itemCount: 1 makes the cursor fire onAdvance every beatsPerChord beats
    // forever — this component tracks its own sequence/cursorIndex in
    // advance(), the service's own index is unused, it's purely a metronome tick here
    // (same convention as caged-execution.component.ts's startBpmTimer()).
    this.beatCursor.start({
      bpm: this.bpm || 60,
      itemCount: 1,
      beatsPerItem: this.drill()!.beatsPerChord,
      loop: true,
      onBeat: () => {},
      onAdvance: () => this.advance(),
    })
  }

  private resolveEntryPositions(entry: DrawnDegreeTriad): ResolvedTriadPosition[] {
    const shape = this.shapes().find(
      (s) =>
        s.quality === entry.quality &&
        s.stringSet === entry.stringSet &&
        s.inversion === entry.inversion,
    )
    return shape ? resolveAbsolutePositions(shape, entry.root) : []
  }

  private randomUnit(previousEntry: DrawnDegreeTriad | null): DrawnDegreeTriad[] {
    const drill = this.drill()!
    const scale = this.scale()!
    const degrees = deriveScaleDegrees(scale)

    for (let attempt = 0; attempt < MAX_UNIT_ATTEMPTS; attempt++) {
      const degreeIndex = pick(drill.selectedDegrees)
      const stringSet = pick(drill.stringSets)
      const degree = degrees[degreeIndex]
      if (!degree || !SUPPORTED_QUALITIES.includes(degree.quality)) continue

      const rootPitchClass =
        (CHROMATIC_NOTES.indexOf(scale.root) + scale.scaleType.intervals[degreeIndex]!) % 12
      const root = CHROMATIC_NOTES[rootPitchClass]!

      if (drill.inversionMode === 'fixed') {
        const shape = this.shapes().find(
          (s) =>
            s.quality === degree.quality &&
            s.stringSet === stringSet &&
            s.inversion === drill.inversion,
        )
        if (!shape) continue
        const positions = resolveAbsolutePositions(shape, root)
        if (positions.every((p) => p.fret >= drill.fretFrom && p.fret <= drill.fretTo)) {
          return [
            { degreeIndex, root, quality: degree.quality, stringSet, inversion: drill.inversion! },
          ]
        }
        continue
      }

      const candidates: { inversion: TriadInversion; positions: ResolvedTriadPosition[] }[] = []
      for (const inversion of ALL_INVERSIONS) {
        const shape = this.shapes().find(
          (s) =>
            s.quality === degree.quality && s.stringSet === stringSet && s.inversion === inversion,
        )
        if (!shape) continue
        const positions = resolveAbsolutePositions(shape, root)
        if (positions.every((p) => p.fret >= drill.fretFrom && p.fret <= drill.fretTo)) {
          candidates.push({ inversion, positions })
        }
      }
      if (candidates.length === 0) continue

      if (drill.inversionMode === 'all_three') {
        return candidates.map((c) => ({
          degreeIndex,
          root,
          quality: degree.quality,
          stringSet,
          inversion: c.inversion,
        }))
      }

      // 'closest' — pick whichever in-range inversion sits nearest (by average
      // fret) to the previous unit's chosen position; falls back to 'root' on
      // the very first unit of the session (previousEntry is null).
      const previousPositions = previousEntry ? this.resolveEntryPositions(previousEntry) : null
      const chosen = pickClosestInversion(candidates, previousPositions)
      return [
        { degreeIndex, root, quality: degree.quality, stringSet, inversion: chosen.inversion },
      ]
    }
    // Fallback (should be unreachable given valid drill config): fixed/root inversion, no range check.
    const degreeIndex = pick(drill.selectedDegrees)
    const stringSet = pick(drill.stringSets)
    const degree = degrees[degreeIndex]!
    const rootPitchClass =
      (CHROMATIC_NOTES.indexOf(scale.root) + scale.scaleType.intervals[degreeIndex]!) % 12
    return [
      {
        degreeIndex,
        root: CHROMATIC_NOTES[rootPitchClass]!,
        quality: degree.quality,
        stringSet,
        inversion: drill.inversionMode === 'fixed' ? drill.inversion! : 'root',
      },
    ]
  }

  private readonly onKeydown = (e: KeyboardEvent): void => {
    if (isShortcutBlocked(e, this.el.nativeElement)) return
    if (this.sequence().length === 0) return
    if (this.drill()?.advanceMode !== 'manual') return
    const key = this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote
    if (matchesKey(e, key)) {
      e.preventDefault()
      this.advance()
    }
  }
}
