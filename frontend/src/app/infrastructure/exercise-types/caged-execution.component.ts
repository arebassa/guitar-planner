import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core'
import { TranslatePipe } from '@ngx-translate/core'
import { Button } from 'primeng/button'
import { Tooltip } from 'primeng/tooltip'
import { Skeleton } from 'primeng/skeleton'
import { Message } from 'primeng/message'
import { ChordDiagramComponent } from '../library/chord-diagram.component'
import { ChordService } from '../../application/chord.service'
import { ChordFingeringService } from '../../application/chord-fingering.service'
import { BeatCursorService } from '../shared/beat-cursor.service'
import type { Chord } from '../../domain/chord'
import type { CagedShapeLetter, ChordFingering } from '../../domain/chord-fingering'
import {
  DEFAULT_KEYBINDINGS,
  type ExecutionKeybindings,
  type GuitarProDisplayPreferences,
} from '../../domain/user-settings'
import type { ExerciseExecutionComponent } from '../../domain/exercise-type'
import { isShortcutBlocked } from '../shared/shortcut'

const CAGED_SHAPE_LETTERS: readonly CagedShapeLetter[] = ['C', 'A', 'G', 'E', 'D']

type CagedSequenceType = 'fixed' | 'custom' | 'random'
type CagedAdvanceMode = 'bpm' | 'manual'

// Maximized Execution Mode (issue #431) — same mechanism as
// DegreeChangesExecutionComponent (issue #377): scale everything against the
// exercise shell's known normal width, capped at 4x. Unlike Degree Changes,
// the whole card (shape strip + diagram) scales together, not just the text.
const NORMAL_SHELL_WIDTH = 960
const MAX_SCALE = 4
const BASE_SHAPE_CHIP_MIN_WIDTH = 56
const BASE_SHAPE_CHIP_PADDING_V = 8
const BASE_SHAPE_CHIP_PADDING_H = 12
const BASE_SHAPE_CHIP_FONT_SIZE = 22.4 // 1.4rem at the default 16px root
const BASE_DIAGRAM_WRAPPER_WIDTH = 180 // same standard size app-chord-diagram uses elsewhere (issue #426)

function keyLabel(key: string): string {
  if (key === 'Space') return '␣'
  if (key === 'Enter') return '↵'
  return key.toUpperCase()
}

function matchesKey(e: KeyboardEvent, key: string): boolean {
  if (key === 'Space') return e.key === ' '
  return e.key.toLowerCase() === key.toLowerCase()
}

function shuffle<T>(items: T[]): T[] {
  const s = [...items]
  for (let i = s.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[s[i], s[j]] = [s[j], s[i]]
  }
  return s
}

/**
 * Interactive execution for a `caged` exercise. Cycles a cursor through the
 * exercise's selected CAGED shapes (fixed CAGED order, a custom order, or
 * reshuffled every lap), advancing automatically (BPM) or manually
 * ("Siguiente"). Each shape always shows its letter; a one-way "Pista" button
 * reveals its fingering diagram, which then stays revealed for the rest of
 * the execution (scaffolded recall, not a per-question quiz — see
 * CONTEXT.md's "CAGED" entry). Fingerings resolve live from the Chord's
 * currently-tagged ChordFingerings, never a frozen snapshot — a shape that
 * lost its tag is silently skipped. See specs/ui/caged-execution-component.spec.md
 * and ADR-0054.
 */
@Component({
  selector: 'app-caged-execution',
  standalone: true,
  imports: [TranslatePipe, Button, Tooltip, Skeleton, Message, ChordDiagramComponent],
  styles: [
    `
      .caged-execution {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .loading-screen {
        padding: 24px 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        max-width: 480px;
        margin: 0 auto;
        width: 100%;
      }
      .exec-screen {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .exec-header {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 10px 16px;
        border-bottom: 1px solid var(--surface-border);
        flex-shrink: 0;
      }
      .exec-title {
        font-size: var(--text-base);
        font-weight: 600;
        color: var(--text-color-secondary);
      }
      .shape-strip {
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 16px;
        flex-shrink: 0;
      }
      .shape-chip {
        display: flex;
        align-items: center;
        justify-content: center;
        min-width: 56px;
        padding: 8px 12px;
        border-radius: 6px;
        border: 2px solid var(--surface-border);
        background: var(--surface-card);
        font-size: 1.4rem;
        font-weight: 700;
        color: var(--text-color);
        font-family: var(--font-mono, monospace);
        line-height: 1;
        user-select: none;
        transition:
          border-color 0.15s,
          background 0.15s;
      }
      .shape-chip.active {
        border-color: var(--primary-color);
        background: color-mix(in srgb, var(--primary-color) 12%, transparent);
        color: var(--primary-color);
      }
      .diagram-wrapper {
        width: 180px;
        margin: 0 auto;
        padding: 8px 16px 20px;
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .diagram-placeholder {
        width: 100%;
        aspect-ratio: 0.93;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 2px dashed var(--surface-border);
        border-radius: 8px;
        color: var(--text-color-secondary);
        font-size: 2rem;
      }
      .exec-controls {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 12px 16px;
        border-top: 1px solid var(--surface-border);
        flex-shrink: 0;
        flex-wrap: wrap;
      }
      @media (max-width: 479px) {
        .shape-chip {
          min-width: 48px;
          padding: 6px 8px;
          font-size: 1.2rem;
        }
        .diagram-wrapper {
          width: 140px;
        }
        .exec-header {
          padding: 8px 12px;
        }
      }
    `,
  ],
  template: `
    <div class="caged-execution">
      @if (loadError()) {
        <div class="loading-screen">
          <p-message severity="error" [text]="'exercise.caged.execution.load_error' | translate" />
        </div>
      } @else if (loading()) {
        <div class="loading-screen">
          <p-skeleton height="48px" styleClass="w-full mb-3" />
          <p-skeleton height="180px" styleClass="w-full" />
        </div>
      } @else {
        <div class="exec-screen">
          <div class="exec-header">
            <span class="exec-title">{{ chord()!.name }}</span>
          </div>

          <div class="shape-strip">
            @for (letter of sequence(); track $index; let i = $index) {
              <div
                class="shape-chip"
                [class.active]="cursorIndex() === i"
                [style.min-width.px]="maximized ? shapeChipMinWidth() : null"
                [style.padding]="
                  maximized ? shapeChipPaddingV() + 'px ' + shapeChipPaddingH() + 'px' : null
                "
                [style.font-size.px]="maximized ? shapeChipFontSize() : null"
              >
                {{ letter }}
              </div>
            }
          </div>

          <div class="diagram-wrapper" [style.width.px]="maximized ? diagramWrapperWidth() : null">
            @if (hintRevealed() && currentFingering(); as fingering) {
              <app-chord-diagram [fingeringData]="fingering.fingeringData" />
            } @else {
              <div class="diagram-placeholder">
                <i class="pi pi-eye-slash"></i>
              </div>
            }
          </div>

          <div class="exec-controls">
            @if (!hintRevealed()) {
              <p-button
                severity="secondary"
                [label]="'exercise.caged.execution.reveal' | translate"
                icon="pi pi-eye"
                (onClick)="revealHint()"
              />
            }
            @if (advanceMode === 'manual') {
              <p-button
                severity="primary"
                [label]="'exercise.caged.execution.next' | translate"
                icon="pi pi-forward"
                [pTooltip]="nextKeyLabel()"
                tooltipPosition="top"
                [disabled]="paused()"
                (onClick)="advanceShape()"
              />
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class CagedExecutionComponent implements ExerciseExecutionComponent, OnInit, OnDestroy {
  @Input({ required: true }) payload!: Record<string, unknown>
  @Input() bpm: number | null = null
  @Input() keybindings: ExecutionKeybindings | null = null
  @Input() guitarProDisplay: GuitarProDisplayPreferences | null = null
  @Input() maximized = false
  @Output() readonly completed = new EventEmitter<boolean | null>()

  private readonly chordService = inject(ChordService)
  private readonly fingeringService = inject(ChordFingeringService)
  private readonly beatCursor = inject(BeatCursorService)
  private readonly el = inject(ElementRef)

  readonly chord = signal<Chord | null>(null)
  readonly loading = signal(true)
  readonly loadError = signal(false)

  readonly fingeringByLetter = signal<Map<CagedShapeLetter, ChordFingering>>(new Map())

  readonly sequence = signal<CagedShapeLetter[]>([])
  readonly cursorIndex = signal(0)

  // Once true, never reset for the rest of this execution — see class doc.
  readonly hintRevealed = signal(false)

  readonly currentLetter = computed<CagedShapeLetter | null>(
    () => this.sequence()[this.cursorIndex()] ?? null,
  )
  readonly currentFingering = computed<ChordFingering | null>(() => {
    const letter = this.currentLetter()
    return letter ? (this.fingeringByLetter().get(letter) ?? null) : null
  })

  readonly nextKeyLabel = computed(() =>
    keyLabel(this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote),
  )

  // Maximized Execution Mode — real available width of this component's own
  // host, tracked via ResizeObserver. Not a `computed()`: `maximized` is a
  // plain `@Input`, not a signal, so a memoized computed wouldn't re-run when
  // it toggles; these are plain methods, recomputed on every template check.
  private resizeObserver: ResizeObserver | null = null
  private readonly containerWidth = signal(0)

  private get chordId(): string {
    return this.payload['chordId'] as string
  }

  private get selectedShapes(): CagedShapeLetter[] {
    return (this.payload['selectedShapes'] as CagedShapeLetter[] | undefined) ?? []
  }

  private get sequenceType(): CagedSequenceType {
    return (this.payload['sequenceType'] as CagedSequenceType | undefined) ?? 'fixed'
  }

  private get customOrder(): CagedShapeLetter[] {
    return (this.payload['customOrder'] as CagedShapeLetter[] | undefined) ?? []
  }

  get advanceMode(): CagedAdvanceMode {
    return (
      this.frozen?.advanceMode ??
      (this.payload['advanceMode'] as CagedAdvanceMode | undefined) ??
      'bpm'
    )
  }

  /** Settings frozen in the Practice (ADR-0080). */
  private get frozen(): { advanceMode?: CagedAdvanceMode; beatsPerShape?: number } | undefined {
    return this.payload['config'] as
      | { advanceMode?: CagedAdvanceMode; beatsPerShape?: number }
      | undefined
  }

  private get beatsPerShape(): number {
    return this.frozen?.beatsPerShape ?? (this.payload['beatsPerShape'] as number | undefined) ?? 4
  }

  maximizedScale(): number {
    if (!this.maximized) return 1
    const available = this.containerWidth()
    if (!available) return 1
    return Math.min(MAX_SCALE, Math.max(1, available / NORMAL_SHELL_WIDTH))
  }

  shapeChipMinWidth(): number {
    return BASE_SHAPE_CHIP_MIN_WIDTH * this.maximizedScale()
  }

  shapeChipPaddingV(): number {
    return BASE_SHAPE_CHIP_PADDING_V * this.maximizedScale()
  }

  shapeChipPaddingH(): number {
    return BASE_SHAPE_CHIP_PADDING_H * this.maximizedScale()
  }

  shapeChipFontSize(): number {
    return BASE_SHAPE_CHIP_FONT_SIZE * this.maximizedScale()
  }

  diagramWrapperWidth(): number {
    return BASE_DIAGRAM_WRAPPER_WIDTH * this.maximizedScale()
  }

  async ngOnInit(): Promise<void> {
    document.addEventListener('keydown', this.onKeydown)
    this.resizeObserver = new ResizeObserver((entries) => {
      this.containerWidth.set(entries[0]?.contentRect.width ?? 0)
    })
    this.resizeObserver.observe(this.el.nativeElement)

    if (!this.chordId) {
      this.loadError.set(true)
      this.loading.set(false)
      return
    }

    try {
      const [chord, fingerings] = await Promise.all([
        this.chordService.getById(this.chordId),
        this.fingeringService.getAll(this.chordId),
      ])
      this.chord.set(chord)
      this.fingeringByLetter.set(
        new Map(
          fingerings
            .filter((f) => f.cagedShape && this.selectedShapes.includes(f.cagedShape))
            .map((f) => [f.cagedShape!, f]),
        ),
      )
      if (this.buildSequence().length === 0) {
        this.loadError.set(true)
      }
    } catch {
      this.loadError.set(true)
    } finally {
      this.loading.set(false)
    }
  }

  ngOnDestroy(): void {
    this.beatCursor.stop()
    document.removeEventListener('keydown', this.onKeydown)
    this.resizeObserver?.disconnect()
  }

  private buildSequence(): CagedShapeLetter[] {
    const valid = this.selectedShapes.filter((l) => this.fingeringByLetter().has(l))
    let ordered: CagedShapeLetter[]
    if (valid.length === 0) {
      ordered = []
    } else if (this.sequenceType === 'fixed') {
      ordered = CAGED_SHAPE_LETTERS.filter((l) => valid.includes(l))
    } else if (this.sequenceType === 'custom') {
      ordered = this.customOrder.filter((l) => valid.includes(l))
    } else {
      ordered = shuffle(valid)
    }
    this.sequence.set(ordered)
    this.cursorIndex.set(0)
    return ordered
  }

  /** Own flag: in manual mode no timer is running to be asked (issue #658). */
  readonly paused = signal(false)

  start(): void {
    this.paused.set(false)
    if (this.advanceMode === 'bpm') this.startBpmTimer()
  }

  private startBpmTimer(): void {
    // itemCount: 1 makes the cursor "advance" (fire onAdvance) every
    // beatsPerShape beats forever — this component tracks its own
    // sequence/cursorIndex in advanceShape(), so the service's own index is
    // unused, it's purely a metronome tick here.
    this.beatCursor.start({
      bpm: this.bpm || 60,
      itemCount: 1,
      beatsPerItem: this.beatsPerShape,
      loop: true,
      onBeat: () => {},
      onAdvance: () => this.advanceShape(),
    })
  }

  advanceShape(): void {
    if (this.paused()) return
    if (this.cursorIndex() >= this.sequence().length - 1) {
      if (this.sequenceType === 'random') {
        this.buildSequence()
      } else {
        this.cursorIndex.set(0)
      }
    } else {
      this.cursorIndex.update((n) => n + 1)
    }
    this.scrollActiveToCenter()
  }

  private scrollActiveToCenter(): void {
    setTimeout(() => {
      this.el.nativeElement
        .querySelector('.shape-chip.active')
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    }, 0)
  }

  revealHint(): void {
    this.hintRevealed.set(true)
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

  private readonly onKeydown = (e: KeyboardEvent): void => {
    if (isShortcutBlocked(e, this.el.nativeElement)) return
    if (this.loading() || this.loadError()) return
    const key = this.keybindings?.nextNote ?? DEFAULT_KEYBINDINGS.nextNote
    if (matchesKey(e, key)) {
      e.preventDefault()
      this.advanceShape()
    }
  }
}
