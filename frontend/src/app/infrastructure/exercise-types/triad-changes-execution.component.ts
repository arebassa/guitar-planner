import {
  Component,
  Input,
  Output,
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
  type ResolvedTriadPosition,
} from '../../domain/triad-shape-resolution'
import {
  stringsOfSet,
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

export interface TriadChangesPayloadV1 {
  version: 1
  triadDrillId: string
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
const BATCH_SIZE = 30
const MAX_UNIT_ATTEMPTS = 50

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
        justify-content: center;
        overflow-x: auto;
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
                'triad_changes.execution.draw_counter' | translate: { current: queueIndex() + 1 }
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
                (onClick)="advance()"
                [pTooltip]="nextKeyHint()"
                tooltipPosition="top"
              />
            </div>
          }

          <div class="fretboard-section">
            <app-fretboard-svg
              [fretFrom]="fretboardWindow().from"
              [fretTo]="fretboardWindow().to"
              [strings]="stringsOfSet(c.stringSet)"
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

  readonly drill = signal<TriadDrill | null>(null)
  readonly scale = signal<Scale | null>(null)
  readonly shapes = signal<TriadShape[]>([])
  readonly drillError = signal(false)

  private lastGeneratedEntry: DrawnDegreeTriad | null = null

  readonly queue = signal<DrawnDegreeTriad[]>([])
  readonly queueIndex = signal(0)
  readonly current = computed<DrawnDegreeTriad | null>(
    () => this.queue()[this.queueIndex()] ?? null,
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

  readonly markers = computed<FretboardMarker[]>(() => this.currentPositions())

  readonly fretboardWindow = computed<{ from: number; to: number }>(() => {
    const positions = this.currentPositions()
    if (positions.length === 0) return { from: 0, to: 4 }
    const frets = positions.map((p) => p.fret)
    return { from: Math.max(0, Math.min(...frets) - 1), to: Math.min(22, Math.max(...frets) + 1) }
  })

  readonly nextKeyHint = computed(
    () => `[ ${keyLabel(this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote)} ]`,
  )

  readonly stringsOfSet = stringsOfSet

  // Quick Practice (ADR-0067) auto-starts the instant this component exists
  // — start() can fire synchronously before ngOnInit's own drill/scale/
  // shapes fetch below has resolved. When that happens, defer the actual
  // queue population until the data arrives instead of dereferencing a
  // still-null drill()/scale().
  private startRequested = false

  async ngOnInit(): Promise<void> {
    document.addEventListener('keydown', this.onKeydown)
    const id = this.payload['triadDrillId'] as string | undefined
    if (!id) {
      this.drillError.set(true)
      return
    }
    try {
      const drill = await this.drillService.getById(id)
      const [scale, shapes] = await Promise.all([
        this.scaleService.getById(drill.scaleId),
        this.shapeService.getAll(),
      ])
      this.drill.set(drill)
      this.scale.set(scale)
      this.shapes.set(shapes)
      if (this.startRequested) {
        this.startRequested = false
        this.beginQueue()
      }
    } catch {
      this.drillError.set(true)
    }
  }

  ngOnDestroy(): void {
    this.beatCursor.stop()
    document.removeEventListener('keydown', this.onKeydown)
  }

  start(): void {
    if (!this.drill() || !this.scale()) {
      this.startRequested = true
      return
    }
    this.beginQueue()
  }

  private beginQueue(): void {
    this.lastGeneratedEntry = null
    this.queue.set(this.randomUnits(BATCH_SIZE))
    this.queueIndex.set(0)
    if (this.drill()!.advanceMode === 'bpm') this.startBpmCursor()
  }

  advance(): void {
    this.queueIndex.update((n) => n + 1)
    if (this.queueIndex() >= this.queue().length - 3) {
      this.queue.update((q) => [...q, ...this.randomUnits(BATCH_SIZE)])
    }
  }

  finish(): void {
    this.beatCursor.stop()
    this.completed.emit(null)
  }

  pause(): void {
    this.beatCursor.pause()
  }

  resume(): void {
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
    // forever — this component tracks its own queue/queueIndex in advance(),
    // the service's own index is unused, it's purely a metronome tick here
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

  private randomUnits(n: number): DrawnDegreeTriad[] {
    const out: DrawnDegreeTriad[] = []
    while (out.length < n) {
      const previousEntry = out.length > 0 ? out[out.length - 1]! : this.lastGeneratedEntry
      out.push(...this.randomUnit(previousEntry))
    }
    this.lastGeneratedEntry = out[out.length - 1]!
    return out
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
    const target = e.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
    if (this.queue().length === 0) return
    if (this.drill()?.advanceMode !== 'manual') return
    const key = this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote
    if (matchesKey(e, key)) {
      e.preventDefault()
      this.advance()
    }
  }
}
