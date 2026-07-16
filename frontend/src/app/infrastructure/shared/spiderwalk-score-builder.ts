import type { SpiderwalkStep, ExecutionTechnique } from '../../domain/spiderwalk-drill'

// Fixed 4/4 time signature, one quarter-note beat per Step (ADR-0050) — every
// 4 Steps fill exactly one bar/compás, matching a real 4/4 measure instead of
// cramming the whole pattern into a single bar.
const BEATS_PER_BAR = 4

export interface BuiltSpiderwalkScore {
  score: import('@coderline/alphatab').model.Score
  /** Parallel to the input `steps` array, in the same order — lets callers
   *  map AlphaTab's `playedBeatChanged` event (which emits a `Beat`) back to
   *  the step index it corresponds to. */
  beats: import('@coderline/alphatab').model.Beat[]
}

/** Builds an AlphaTab `Score` programmatically from a `SpiderwalkDrill`'s
 *  Steps — not parsed from an imported file (ADR-0050, decision 5). Shared
 *  by the drill-form's live preview (fixed 60 BPM reference tempo) and the
 *  execution component (real Exercise BPM) — the only difference between
 *  the two callers is the `tempo` argument.
 *
 *  Fret/string values on each Step are absolute, exactly as authored — no
 *  transposition happens here. `string` is converted from this app's
 *  convention (1 = high e, 6 = low E) to AlphaTab's own (1 = lowest string)
 *  via `7 - step.string`.
 *
 *  Fixed 4/4 time signature, one quarter-note beat per Step: every 4 Steps
 *  fill exactly one bar/compás — a new `MasterBar`/`Bar` is started every
 *  `BEATS_PER_BAR` steps rather than cramming the whole pattern into a
 *  single bar.
 *
 *  Technique mapping:
 *  - `alternate_picking` sets `Beat.pickStroke`, alternating Down/Up only
 *    across consecutive steps that use it (the toggle resets to Down when a
 *    step doesn't use alternate picking).
 *  - `hammer_on`/`pull_off` describe the arrival at a step from the
 *    *previous* one, so the flag (`Note.isHammerPullOrigin`) is set on the
 *    previous note, not the step's own note. The first step in the sequence
 *    has no previous note, so a hammer_on/pull_off technique stored on it is
 *    silently ignored. AlphaTab infers hammer-on vs. pull-off rendering from
 *    whether the destination fret is higher or lower than the origin.
 */
export function buildSpiderwalkScore(
  steps: SpiderwalkStep[],
  defaultTechnique: ExecutionTechnique,
  tempo: number,
  alphaTab: typeof import('@coderline/alphatab'),
): BuiltSpiderwalkScore {
  const score = new alphaTab.model.Score()

  const track = new alphaTab.model.Track()
  const staff = new alphaTab.model.Staff()
  staff.stringTuning = alphaTab.model.Tuning.getDefaultTuningFor(6)!
  track.addStaff(staff)
  score.addTrack(track)

  const beats: import('@coderline/alphatab').model.Beat[] = []
  const notesInOrder: import('@coderline/alphatab').model.Note[] = []
  let alternatePickToggle: import('@coderline/alphatab').model.PickStroke =
    alphaTab.model.PickStroke.Down
  let voice: import('@coderline/alphatab').model.Voice | null = null

  steps.forEach((step, index) => {
    if (index % BEATS_PER_BAR === 0) {
      const masterBar = new alphaTab.model.MasterBar()
      masterBar.timeSignatureNumerator = 4
      masterBar.timeSignatureDenominator = 4
      if (index === 0) {
        // Score.tempo is a read-only getter derived from the first
        // MasterBar's tempo automation — there's no direct setter, so the
        // constant tempo is expressed as a single non-linear automation at
        // the very start of the first bar.
        masterBar.tempoAutomations.push(
          alphaTab.model.Automation.buildTempoAutomation(false, 0, tempo, 0),
        )
      }
      score.addMasterBar(masterBar)

      const bar = new alphaTab.model.Bar()
      staff.addBar(bar)
      voice = new alphaTab.model.Voice()
      bar.addVoice(voice)
    }

    const beat = new alphaTab.model.Beat()
    beat.duration = alphaTab.model.Duration.Quarter
    voice!.addBeat(beat)
    beats.push(beat)

    const note = new alphaTab.model.Note()
    note.fret = step.fret
    note.string = 7 - step.string
    beat.addNote(note)
    notesInOrder.push(note)

    const effectiveTechnique = step.technique ?? defaultTechnique
    if (effectiveTechnique === 'alternate_picking') {
      beat.pickStroke = alternatePickToggle
      alternatePickToggle =
        alternatePickToggle === alphaTab.model.PickStroke.Down
          ? alphaTab.model.PickStroke.Up
          : alphaTab.model.PickStroke.Down
    } else {
      alternatePickToggle = alphaTab.model.PickStroke.Down
    }
  })

  for (let i = 1; i < steps.length; i++) {
    const technique = steps[i].technique ?? defaultTechnique
    if (technique === 'hammer_on' || technique === 'pull_off') {
      notesInOrder[i - 1].isHammerPullOrigin = true
    }
  }

  score.finish(new alphaTab.Settings())

  return { score, beats }
}
