import { noteAt, zoneOf } from './fretboard-zone'

describe('fretboard zone', () => {
  it('names a position, string 1 being the highest', () => {
    expect(noteAt({ string: 1, fret: 0 })).toBe('E')
    expect(noteAt({ string: 4, fret: 7 })).toBe('A')
  })

  it('writes positions as ranges, sharing strings with the same frets', () => {
    const positions = [3, 4].flatMap((string) => [0, 1, 2, 5].map((fret) => ({ string, fret })))

    expect(zoneOf([...positions, { string: 6, fret: 8 }])).toEqual({
      include: [
        { strings: [3, 4], frets: [{ from: 0, to: 2 }, 5] },
        { strings: [6], frets: [8] },
      ],
    })
  })
})
