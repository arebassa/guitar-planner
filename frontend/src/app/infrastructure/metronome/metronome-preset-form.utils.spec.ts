import { beatsFromBasic, basicFromBeats, beatsPerBar } from './metronome-preset-form.utils'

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
