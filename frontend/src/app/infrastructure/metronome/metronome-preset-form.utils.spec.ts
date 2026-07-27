import {
  beatsFromBasic,
  basicFromBeats,
  beatsPerBar,
  cycleCell,
  resizePulse,
  resizeBar,
  approximateBasicFromBeats,
  rampValidationErrors,
  isRampValid,
  SOUND_CYCLE,
} from './metronome-preset-form.utils'
import type { MetronomeBeat } from '../../domain/metronome-preset'

const BASE_RAMP = {
  rampEnabled: false,
  rampMode: 'ceiling' as const,
  rampOffsetBpm: null,
  startBpm: null,
  maxBpm: null,
  rampInterval: null,
  rampIncrementBpm: null,
}

describe('beatsPerBar', () => {
  it('returns the numerator for simple time signatures', () => {
    expect(beatsPerBar('2/4')).toBe(2)
    expect(beatsPerBar('3/4')).toBe(3)
    expect(beatsPerBar('4/4')).toBe(4)
    expect(beatsPerBar('5/4')).toBe(5)
  })

  it('groups compound time signatures by real dotted pulse, not raw eighth count', () => {
    expect(beatsPerBar('6/8')).toBe(2)
    expect(beatsPerBar('9/8')).toBe(3)
    expect(beatsPerBar('12/8')).toBe(4)
  })

  it('defaults 7/8 to a 2+2+3 grouping (3 pulses)', () => {
    expect(beatsPerBar('7/8')).toBe(3)
  })
})

describe('beatsFromBasic', () => {
  it('sounds every pulse with the chosen sound when everyPulse is true', () => {
    const beats = beatsFromBasic('4/4', true, 1, 'click', false)
    expect(beats).toHaveLength(4)
    for (const beat of beats) {
      expect(beat.subdivisionCount).toBe(1)
      expect(beat.cells).toEqual([{ sound: 'click', accent: false }])
    }
  })

  it('silences every pulse but the first when everyPulse is false', () => {
    const beats = beatsFromBasic('4/4', false, 1, 'click', true)
    expect(beats[0].cells).toEqual([{ sound: 'click', accent: true }])
    for (const beat of beats.slice(1)) {
      expect(beat.subdivisionCount).toBe(1)
      expect(beat.cells).toEqual([{ sound: 'silent', accent: false }])
    }
  })

  it('only accents the very first cell of the bar, not every cell of pulse 1', () => {
    const beats = beatsFromBasic('4/4', true, 2, 'click', true)
    expect(beats[0].cells).toEqual([
      { sound: 'click', accent: true },
      { sound: 'click', accent: false },
    ])
  })

  it('does not accent anything when accentFirst is false', () => {
    const beats = beatsFromBasic('4/4', true, 1, 'click', false)
    expect(beats.every((b) => b.cells.every((c) => !c.accent))).toBe(true)
  })
})

describe('basicFromBeats', () => {
  it('round-trips every-pulse presets losslessly', () => {
    const beats = beatsFromBasic('4/4', true, 2, 'cowbell', true)
    expect(basicFromBeats(beats)).toEqual({
      everyPulse: true,
      subdivisionCount: 2,
      sound: 'cowbell',
      accentFirst: true,
    })
  })

  it('round-trips first-pulse-only presets losslessly', () => {
    const beats = beatsFromBasic('4/4', false, 3, 'wood', false)
    expect(basicFromBeats(beats)).toEqual({
      everyPulse: false,
      subdivisionCount: 3,
      sound: 'wood',
      accentFirst: false,
    })
  })

  it('returns null when pulse 0 is silent', () => {
    expect(
      basicFromBeats([{ subdivisionCount: 1, cells: [{ sound: 'silent', accent: false }] }]),
    ).toBeNull()
  })

  it('returns null when other pulses use a different sound than pulse 0', () => {
    const beats = beatsFromBasic('4/4', true, 1, 'click', false)
    beats[2] = { subdivisionCount: 1, cells: [{ sound: 'beep', accent: false }] }
    expect(basicFromBeats(beats)).toBeNull()
  })

  it('returns null when a non-first pulse is accented', () => {
    const beats = beatsFromBasic('4/4', true, 1, 'click', false)
    beats[1] = { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] }
    expect(basicFromBeats(beats)).toBeNull()
  })

  it('returns null when subdivisions are mixed across pulses', () => {
    const beats = beatsFromBasic('4/4', true, 1, 'click', false)
    beats[1] = {
      subdivisionCount: 2,
      cells: [
        { sound: 'click', accent: false },
        { sound: 'click', accent: false },
      ],
    }
    expect(basicFromBeats(beats)).toBeNull()
  })
})

describe('cycleCell', () => {
  it('cycles a cell through the 9-state SOUND_CYCLE in order', () => {
    let beats: MetronomeBeat[] = [
      { subdivisionCount: 1, cells: [{ sound: 'silent', accent: false }] },
    ]
    for (const expected of SOUND_CYCLE.slice(1)) {
      beats = cycleCell(beats, 0, 0)
      expect(beats[0].cells[0]).toEqual(expected)
    }
    // one more cycle wraps back to silent
    beats = cycleCell(beats, 0, 0)
    expect(beats[0].cells[0]).toEqual({ sound: 'silent', accent: false })
  })

  it('only mutates the targeted cell, not siblings or other pulses', () => {
    const beats: MetronomeBeat[] = [
      {
        subdivisionCount: 2,
        cells: [
          { sound: 'click', accent: false },
          { sound: 'click', accent: false },
        ],
      },
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
    ]
    const next = cycleCell(beats, 0, 0)
    expect(next[0].cells[0]).toEqual({ sound: 'click', accent: true })
    expect(next[0].cells[1]).toEqual({ sound: 'click', accent: false })
    expect(next[1]).toEqual(beats[1])
  })
})

describe('resizePulse', () => {
  it('trims cells from the end when shrinking', () => {
    const beats: MetronomeBeat[] = [
      {
        subdivisionCount: 4,
        cells: [
          { sound: 'click', accent: true },
          { sound: 'click', accent: false },
          { sound: 'beep', accent: false },
          { sound: 'wood', accent: false },
        ],
      },
    ]
    const next = resizePulse(beats, 0, 2)
    expect(next[0].subdivisionCount).toBe(2)
    expect(next[0].cells).toEqual([
      { sound: 'click', accent: true },
      { sound: 'click', accent: false },
    ])
  })

  it('pads with silent cells when growing', () => {
    const beats: MetronomeBeat[] = [
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
    ]
    const next = resizePulse(beats, 0, 3)
    expect(next[0].subdivisionCount).toBe(3)
    expect(next[0].cells).toEqual([
      { sound: 'click', accent: true },
      { sound: 'silent', accent: false },
      { sound: 'silent', accent: false },
    ])
  })

  it('does not touch other pulses', () => {
    const beats: MetronomeBeat[] = [
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
      { subdivisionCount: 1, cells: [{ sound: 'beep', accent: false }] },
    ]
    const next = resizePulse(beats, 0, 2)
    expect(next[1]).toEqual(beats[1])
  })
})

describe('resizeBar', () => {
  it('preserves existing pulses by index when growing the bar', () => {
    const beats = beatsFromBasic('3/4', true, 1, 'click', true)
    const next = resizeBar(beats, '4/4')
    expect(next).toHaveLength(4)
    expect(next[0]).toEqual(beats[0])
    expect(next[1]).toEqual(beats[1])
    expect(next[2]).toEqual(beats[2])
    // the new 4th pulse defaults to silent
    expect(next[3]).toEqual({ subdivisionCount: 1, cells: [{ sound: 'silent', accent: false }] })
  })

  it('drops trailing pulses when shrinking the bar', () => {
    const beats = beatsFromBasic('4/4', true, 1, 'click', true)
    const next = resizeBar(beats, '3/4')
    expect(next).toHaveLength(3)
    expect(next).toEqual(beats.slice(0, 3))
  })

  it('defaults new pulses to the compound subdivision for 6/8', () => {
    const next = resizeBar([], '6/8')
    expect(next).toHaveLength(2)
    for (const beat of next) {
      expect(beat.subdivisionCount).toBe(3)
      expect(beat.cells).toHaveLength(3)
      expect(beat.cells.every((c) => c.sound === 'silent')).toBe(true)
    }
  })
})

describe('approximateBasicFromBeats', () => {
  it('never returns null, even for a non-representable grid', () => {
    const beats: MetronomeBeat[] = [
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
      {
        subdivisionCount: 3,
        cells: [
          { sound: 'beep', accent: false },
          { sound: 'beep', accent: false },
          { sound: 'beep', accent: false },
        ],
      },
    ]
    const result = approximateBasicFromBeats(beats)
    expect(result).not.toBeNull()
    expect(result.subdivisionCount).toBe(1)
  })

  it('picks the most frequently used non-silent sound', () => {
    const beats: MetronomeBeat[] = [
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
      { subdivisionCount: 1, cells: [{ sound: 'beep', accent: false }] },
      { subdivisionCount: 1, cells: [{ sound: 'beep', accent: false }] },
    ]
    expect(approximateBasicFromBeats(beats).sound).toBe('beep')
  })

  it('detects everyPulse from any non-silent cell after the first pulse', () => {
    const withOthers: MetronomeBeat[] = [
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
      { subdivisionCount: 1, cells: [{ sound: 'silent', accent: false }] },
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: false }] },
    ]
    expect(approximateBasicFromBeats(withOthers).everyPulse).toBe(true)

    const firstOnly: MetronomeBeat[] = [
      { subdivisionCount: 1, cells: [{ sound: 'click', accent: true }] },
      { subdivisionCount: 1, cells: [{ sound: 'silent', accent: false }] },
    ]
    expect(approximateBasicFromBeats(firstOnly).everyPulse).toBe(false)
  })
})

describe('rampValidationErrors / isRampValid', () => {
  it('is always valid when rampEnabled is false, regardless of other fields', () => {
    const errors = rampValidationErrors(BASE_RAMP)
    expect(errors).toEqual({
      offsetRequired: false,
      manualRequired: false,
      intervalRequired: false,
      incrementRequired: false,
    })
    expect(isRampValid(BASE_RAMP)).toBe(true)
  })

  it('requires rampOffsetBpm for ceiling/floor when enabled', () => {
    for (const rampMode of ['ceiling', 'floor'] as const) {
      const v = { ...BASE_RAMP, rampEnabled: true, rampMode, rampInterval: 4, rampIncrementBpm: 2 }
      expect(rampValidationErrors(v).offsetRequired).toBe(true)
      expect(isRampValid(v)).toBe(false)

      const valid = { ...v, rampOffsetBpm: 20 }
      expect(rampValidationErrors(valid).offsetRequired).toBe(false)
      expect(isRampValid(valid)).toBe(true)
    }
  })

  it('requires startBpm < maxBpm for manual mode when enabled', () => {
    const missing = {
      ...BASE_RAMP,
      rampEnabled: true,
      rampMode: 'manual' as const,
      rampInterval: 4,
      rampIncrementBpm: 2,
    }
    expect(rampValidationErrors(missing).manualRequired).toBe(true)

    const inverted = { ...missing, startBpm: 120, maxBpm: 100 }
    expect(rampValidationErrors(inverted).manualRequired).toBe(true)

    const equal = { ...missing, startBpm: 100, maxBpm: 100 }
    expect(rampValidationErrors(equal).manualRequired).toBe(true)

    const valid = { ...missing, startBpm: 60, maxBpm: 120 }
    expect(rampValidationErrors(valid).manualRequired).toBe(false)
    expect(isRampValid(valid)).toBe(true)
  })

  it('requires rampInterval and rampIncrementBpm whenever enabled', () => {
    const base = {
      ...BASE_RAMP,
      rampEnabled: true,
      rampMode: 'ceiling' as const,
      rampOffsetBpm: 20,
    }
    expect(rampValidationErrors(base).intervalRequired).toBe(true)
    expect(rampValidationErrors(base).incrementRequired).toBe(true)

    const withInterval = { ...base, rampInterval: 4 }
    expect(rampValidationErrors(withInterval).intervalRequired).toBe(false)
    expect(rampValidationErrors(withInterval).incrementRequired).toBe(true)

    const complete = { ...withInterval, rampIncrementBpm: 2 }
    expect(isRampValid(complete)).toBe(true)
  })
})
