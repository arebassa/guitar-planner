import type { EventEmitter, Type } from '@angular/core'
import type { ExecutionKeybindings, GuitarProDisplayPreferences } from './user-settings'

export const EXERCISE_TYPES = [
  'free',
  'strumming',
  'scales',
  'chord_progression',
  'chord_changes',
  'repertoire',
  'fretboard_notes',
  'fretboard_sweep',
  'degree_changes',
  'sight_reading',
  'guitar_pro',
  'spiderwalk',
  'looper',
  'caged',
  'triad_shapes',
  'triad_changes',
] as const

export type ExerciseType = (typeof EXERCISE_TYPES)[number]

/** One question of a drill (ADR-0082). */
export interface QuestionAnswer {
  id: string
  mode: 'recognition' | 'location' | 'locate_all'
  questionNumber: number
  string: number | null
  fret: number | null
  expectedNote: string
  answerNote: string | null
  answerString: number | null
  answerFret: number | null
  positions: Record<'hits' | 'wrong' | 'missed', { string: number; fret: number }[]> | null
  outcome: 'correct' | 'wrong' | 'timeout' | 'skipped' | 'interrupted'
  responseTimeMs: number | null
  limitMs: number | null
}

/**
 * Contract every exercise-type execution component implements. Self-sufficient:
 * given just `payload` (plus the exercise-level `bpm`/`keybindings`), the
 * component loads any referenced data itself (drill, scale...) via injected
 * services — the same convention `screenComponent`/`pdfComponent` already
 * follow. Owns its own finish/pause logic (what to clean up, when it's
 * actually done) but the *button* lives in the shared execution shell, not in
 * the component itself — `practice-execution-page` calls `finish()`/`pause()`/
 * `resume()` on the active instance from the shell's shared controls. See
 * ADR-0042, ADR-0044.
 */
export interface ExerciseExecutionComponent {
  payload: Record<string, unknown>
  bpm?: number | null
  keybindings?: ExecutionKeybindings | null
  /** Only meaningful for `guitar_pro`; other types ignore it. Persisted on
   *  `UserSettings`, see ADR-0046/ADR-0047. */
  guitarProDisplay?: GuitarProDisplayPreferences | null
  /** Emits when the component itself changes a `guitarProDisplay` field (e.g.
   *  a chip in its own "Ajustes de vista" panel) and wants it persisted. */
  readonly guitarProDisplayChange?: EventEmitter<Partial<GuitarProDisplayPreferences>>
  /** Only meaningful when the type's plugin declares
   *  `hasMaximizableContent: true` — other types ignore it. See Maximized
   *  Execution Mode / Maximized Fretboard Sizing in CONTEXT.md. */
  maximized?: boolean
  /** Emits when the user finishes practicing. Carries whether the success
   *  criterion was met when the component can auto-evaluate it, `null`
   *  otherwise (criterion is then confirmed manually via the shared widget). */
  readonly completed: EventEmitter<boolean | null>
  /** Implement only if the component can end its session on its own while
   *  still showing content before `completed` (e.g. `fretboard_notes`'
   *  results screen), so the actual duration stops there (issue #544). */
  readonly sessionEnded?: EventEmitter<void>
  /** Drills that ask questions: one event per question, as soon as it is settled. */
  readonly answered?: EventEmitter<QuestionAnswer>
  /** Records the question on screen, if any, as interrupted. */
  closeOpenQuestion?(): void
  /** Implement only if the prescribed duration running out can end the
   *  session (ADR-0080). The component decides whether it does. */
  timeExpired?(): void
  /** Called once the student presses the shared shell's "Empezar" button
   *  (and, if the Practice Template configures one, the Pre-Start Countdown
   *  finishes or is skipped). Must start whatever the type's own logic is
   *  (timer, quiz, beat cursor...) — `ngOnInit` no longer starts anything
   *  time-sensitive on its own. A no-op is a valid implementation (e.g.
   *  `guitar_pro`, which already renders independently of readiness). See
   *  ADR-0049. */
  start(): void
  /** Called when the user clicks the shared shell's "Terminar" button. Must
   *  do any of its own cleanup (stop a timer, stop a metronome...) and emit
   *  `completed`. */
  finish(): void
  /** Implement only if the component has something to pause (a running
   *  timer/cursor). When present, the shell shows a pause/resume button. */
  pause?(): void
  resume?(): void
  /** Current pause state, read by the shell to pick the pause/resume icon. */
  isPaused?(): boolean
}

export interface ExerciseTypePlugin {
  readonly typeId: string
  defaultPayload(): Record<string, unknown>
  /** Angular component to render the payload in screen contexts (detail, practice card). Receives `payload: Record<string, unknown>` as input. */
  readonly screenComponent?: Type<unknown>
  /** Angular component to render the payload in print/PDF contexts. Receives `payload: Record<string, unknown>` as input. */
  readonly pdfComponent?: Type<unknown>
  /** Angular component driving practice execution. Implements {@link ExerciseExecutionComponent}. */
  readonly executionComponent?: Type<ExerciseExecutionComponent>
  /** Whether Maximized Execution Mode's toggle is offered for this type — true
   *  when the type's execution component renders an enlargeable visual
   *  diagram, false when there's nothing to enlarge (`free`, `repertoire`).
   *  Defaults to false when omitted. */
  readonly hasMaximizableContent?: boolean
}

export interface ExerciseTypeRegistry {
  register(plugin: ExerciseTypePlugin): void
  resolve(typeId: string): ExerciseTypePlugin | undefined
}
