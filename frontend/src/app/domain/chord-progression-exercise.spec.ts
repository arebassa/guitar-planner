import { barSegments, barsPerCycle, chordAt } from './chord-progression-exercise'

// G G | D Em | C C | G D
const SONG = [4, 2, 2, 4, 2, 2].map((beats) => ({ beats }))

describe('chord progression timeline', () => {
  it('changes chord at pulses 0, 4, 6, 8, 12 and 14 and wraps at 16', () => {
    const starts = Array.from({ length: 33 }, (_, pulse) => pulse).filter(
      (pulse) => chordAt(SONG, pulse).into === 0,
    )
    expect(starts).toEqual([0, 4, 6, 8, 12, 14, 16, 20, 22, 24, 28, 30, 32])
    expect(chordAt(SONG, 16).index).toBe(0)
  })

  it('places interior changes on their pulse', () => {
    expect(barSegments(SONG, 4, 1)).toEqual([
      { from: 0, length: 2, chordIndex: 1, starts: true, nextCycle: false },
      { from: 2, length: 2, chordIndex: 2, starts: true, nextCycle: false },
    ])
    expect(barsPerCycle(SONG, 4)).toBe(4)
  })

  it('carries a chord of six pulses over the bar line', () => {
    const chords = [{ beats: 6 }, { beats: 2 }]
    expect(barSegments(chords, 4, 1)).toEqual([
      { from: 0, length: 2, chordIndex: 0, starts: false, nextCycle: false },
      { from: 2, length: 2, chordIndex: 1, starts: true, nextCycle: false },
    ])
  })
})
