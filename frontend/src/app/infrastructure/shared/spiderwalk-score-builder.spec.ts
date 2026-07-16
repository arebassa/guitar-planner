import { buildSpiderwalkScore } from './spiderwalk-score-builder'
import type { SpiderwalkStep } from '../../domain/spiderwalk-drill'

describe('buildSpiderwalkScore', () => {
  it('builds one Beat/Note per step, in order', async () => {
    const alphaTab = await import('@coderline/alphatab')
    const steps: SpiderwalkStep[] = [
      { finger: 1, fret: 1, string: 6, technique: null },
      { finger: 2, fret: 2, string: 5, technique: null },
      { finger: 3, fret: 3, string: 1, technique: null },
    ]

    const { score, beats } = buildSpiderwalkScore(steps, 'free_picking', 60, alphaTab)

    expect(beats).toHaveLength(3)
    expect(score.tracks).toHaveLength(1)
    const voice = score.tracks[0].staves[0].bars[0].voices[0]
    expect(voice.beats).toHaveLength(3)
    // string 6 (app: low E) -> AlphaTab string 1; string 1 (app: high e) -> AlphaTab string 6
    expect(voice.beats[0].notes[0].string).toBe(1)
    expect(voice.beats[1].notes[0].string).toBe(2)
    expect(voice.beats[2].notes[0].string).toBe(6)
    expect(voice.beats[0].notes[0].fret).toBe(1)
    expect(voice.beats[1].notes[0].fret).toBe(2)
    expect(voice.beats[2].notes[0].fret).toBe(3)
  })

  it('sets a quarter-note duration on every beat, fixed regardless of technique', async () => {
    const alphaTab = await import('@coderline/alphatab')
    const steps: SpiderwalkStep[] = [{ finger: 1, fret: 1, string: 6, technique: 'hammer_on' }]

    const { beats } = buildSpiderwalkScore(steps, 'free_picking', 60, alphaTab)

    expect(beats[0].duration).toBe(alphaTab.model.Duration.Quarter)
  })

  it('marks the PREVIOUS note as the hammer/pull origin, not the step carrying the technique', async () => {
    const alphaTab = await import('@coderline/alphatab')
    const steps: SpiderwalkStep[] = [
      { finger: 1, fret: 1, string: 6, technique: null },
      { finger: 2, fret: 2, string: 6, technique: 'hammer_on' },
      { finger: 3, fret: 3, string: 6, technique: null },
    ]

    const { score } = buildSpiderwalkScore(steps, 'free_picking', 60, alphaTab)
    const notes = score.tracks[0].staves[0].bars[0].voices[0].beats.map((b) => b.notes[0])

    expect(notes[0].isHammerPullOrigin).toBe(true)
    expect(notes[1].isHammerPullOrigin).toBe(false)
    expect(notes[2].isHammerPullOrigin).toBe(false)
  })

  it('ignores a hammer_on/pull_off technique stored on the very first step (no previous note)', async () => {
    const alphaTab = await import('@coderline/alphatab')
    const steps: SpiderwalkStep[] = [
      { finger: 1, fret: 1, string: 6, technique: 'hammer_on' },
      { finger: 2, fret: 2, string: 6, technique: null },
    ]

    const { score } = buildSpiderwalkScore(steps, 'free_picking', 60, alphaTab)
    const notes = score.tracks[0].staves[0].bars[0].voices[0].beats.map((b) => b.notes[0])

    expect(notes[0].isHammerPullOrigin).toBe(false)
  })

  it('falls back to the drill default technique when a step has no override', async () => {
    const alphaTab = await import('@coderline/alphatab')
    const steps: SpiderwalkStep[] = [
      { finger: 1, fret: 1, string: 6, technique: null },
      { finger: 2, fret: 2, string: 6, technique: null },
    ]

    const { score } = buildSpiderwalkScore(steps, 'hammer_on', 60, alphaTab)
    const notes = score.tracks[0].staves[0].bars[0].voices[0].beats.map((b) => b.notes[0])

    expect(notes[0].isHammerPullOrigin).toBe(true)
  })

  it('alternates pick-stroke Down/Up only across consecutive alternate_picking steps, resetting otherwise', async () => {
    const alphaTab = await import('@coderline/alphatab')
    const steps: SpiderwalkStep[] = [
      { finger: 1, fret: 1, string: 6, technique: 'alternate_picking' },
      { finger: 2, fret: 2, string: 6, technique: 'alternate_picking' },
      { finger: 3, fret: 3, string: 6, technique: 'free_picking' },
      { finger: 4, fret: 4, string: 6, technique: 'alternate_picking' },
    ]

    const { beats } = buildSpiderwalkScore(steps, 'free_picking', 60, alphaTab)

    expect(beats[0].pickStroke).toBe(alphaTab.model.PickStroke.Down)
    expect(beats[1].pickStroke).toBe(alphaTab.model.PickStroke.Up)
    expect(beats[3].pickStroke).toBe(alphaTab.model.PickStroke.Down)
  })

  it('uses the standard 6-string tuning', async () => {
    const alphaTab = await import('@coderline/alphatab')
    const steps: SpiderwalkStep[] = [{ finger: 1, fret: 1, string: 6, technique: null }]

    const { score } = buildSpiderwalkScore(steps, 'free_picking', 60, alphaTab)

    expect(score.tracks[0].staves[0].tuning).toHaveLength(6)
  })

  it('sets the given tempo as a MasterBar tempo automation', async () => {
    const alphaTab = await import('@coderline/alphatab')
    const steps: SpiderwalkStep[] = [{ finger: 1, fret: 1, string: 6, technique: null }]

    const { score } = buildSpiderwalkScore(steps, 'free_picking', 90, alphaTab)

    expect(score.tempo).toBe(90)
  })
})
