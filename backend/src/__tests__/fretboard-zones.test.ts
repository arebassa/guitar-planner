import { describe, it, expect } from 'vitest'
import { FRETBOARD_PRESETS } from '../domain/model/fretboard-presets.js'
import { noteAt, zonePositions, zoneField } from '../domain/model/fretboard-zone.js'
import { resolveFretboardConfig } from '../domain/services/fretboard-config.service.js'

const DRILL = {
  fretFrom: 0,
  fretTo: 5,
  strings: [1, 2, 3],
  allowedNotes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  noteCount: 30,
  timer: { mode: 'free' },
  answerMode: { mode: 'pool_only' },
  onWrongAnswer: 'auto_advance',
}

const resolve = async (
  exercise?: Record<string, unknown>,
  variation?: Record<string, unknown>,
  sources = {},
) => {
  const { config } = await resolveFretboardConfig(
    DRILL,
    { overrides: exercise },
    { overrides: variation },
    sources,
  )
  return config as Record<string, any>
}

const at = (positions: { string: number; fret: number }[]) =>
  positions.map((p) => `${p.string}:${p.fret}`)

describe('zones', () => {
  it('unites selectors, removes duplicates and applies exclusions', () => {
    const positions = zonePositions({
      include: [
        { strings: [4], frets: [{ from: 0, to: 2 }, 12] },
        { strings: [4], frets: [2] },
        { strings: [2], frets: [6] },
      ],
      exclude: [{ frets: [1] }],
    })

    expect(at(positions)).toEqual(['2:6', '4:0', '4:2', '4:12'])
  })

  it('knows string 1 is the high E and fret 0 the open string', () => {
    expect([noteAt({ string: 1, fret: 0 }), noteAt({ string: 4, fret: 5 })]).toEqual(['E', 'G'])
  })

  it.each([
    [{ include: [] }],
    [{ include: [{}] }],
    [{ include: [{ strings: [7] }] }],
    [{ include: [{ frets: [23] }] }],
    [{ include: [{ frets: [{ from: 5, to: 4 }] }] }],
    [{ include: [{ frets: [1] }], other: 1 }],
  ])('refuses %j', (zone) => {
    expect(zoneField.accepts(zone)).toBe(false)
  })

  it('offers valid factory zones with stable, unique ids', () => {
    const zones = FRETBOARD_PRESETS.filter((p) => p.kind === 'zone')

    expect(zones.every((p) => zoneField.accepts(p.zone))).toBe(true)
    expect(zones).toHaveLength(18)
    expect(new Set(FRETBOARD_PRESETS.map((p) => p.id)).size).toBe(FRETBOARD_PRESETS.length)
  })
})

describe('fretboard settings resolution', () => {
  it('keeps the drill rectangle and notes when no zone is stated', async () => {
    const config = await resolve()

    expect(config['positions']).toHaveLength(
      zonePositions({ include: [{ strings: [1, 2, 3], frets: [{ from: 0, to: 5 }] }] }).filter(
        (p) => DRILL.allowedNotes.includes(noteAt(p)),
      ).length,
    )
    expect(config).not.toHaveProperty('visibleFrets')
  })

  it('lets a variation narrow the zone of the exercise, ignoring the drill rectangle', async () => {
    const config = await resolve({ zonePresetId: 'zone-full' }, { strings: [3, 4] })

    expect(config['strings']).toEqual([3, 4])
    expect([config['fretFrom'], config['fretTo']]).toEqual([0, 12])
    expect(config['visibleFrets']).toEqual({ from: 0, to: 12 })
  })

  it('allows a single fret while showing the whole neck', async () => {
    const config = await resolve({ zone: { include: [{ frets: [7] }] } })

    expect(at(config['positions'])).toEqual(['1:7', '3:7', '4:7', '5:7', '6:7'])
    expect(config['visibleFrets']).toEqual({ from: 0, to: 12 })
  })

  it('asks exactly the listed positions', async () => {
    const zone = {
      include: [
        { strings: [4], frets: [7] },
        { strings: [3], frets: [9] },
        { strings: [2], frets: [6] },
        { strings: [5], frets: [8] },
      ],
    }

    const config = await resolve({ zone, practicePresetId: 'practice-fluency' })

    expect(at(config['positions'])).toEqual(['2:6', '3:9', '4:7', '5:8'])
    expect(config).toMatchObject({
      timer: { mode: 'countdown', seconds: 5 },
      noteCount: null,
      endCondition: 'time',
    })
  })

  it('lets a field win over the practice preset next to it', async () => {
    const config = await resolve({
      practicePresetId: 'practice-evaluate-quick',
      noteCount: 10,
    })

    expect(config).toMatchObject({ noteCount: 10, endCondition: 'first' })
  })

  it('filters by naturals, a scale or a chord', async () => {
    const sources = {
      scales: {
        findById: async () => ({ root: 'A', scaleType: { intervals: [0, 3, 5] } }) as never,
      },
      chordFingerings: {
        findByChordId: async () =>
          [
            {
              fingeringData: {
                strings: [{ type: 'open' }, { type: 'fret', fret: 1 }, { type: 'muted' }],
              },
            },
          ] as never,
      },
    }

    const scale = await resolve({ noteFilter: { kind: 'scale', scaleId: 's' } }, undefined, sources)
    const chord = await resolve({ noteFilter: { kind: 'chord', chordId: 'c' } }, undefined, sources)

    expect(scale['allowedNotes']).toEqual(['C', 'D', 'A'])
    expect(chord['allowedNotes']).toEqual(['C', 'E'])
  })

  it.each([
    [{ zone: { include: [{ strings: [1], frets: [2] }] }, noteFilter: { kind: 'natural' } }],
    [{ zone: { include: [{ frets: [3] }], exclude: [{ frets: [3] }] } }],
    [{ zonePresetId: 'zone-full', zone: { include: [{ frets: [3] }] } }],
    [{ noteFilter: { kind: 'natural' }, allowedNotes: ['C'] }],
    [{ zonePresetId: 'zone-high', visibleFrets: { from: 0, to: 5 } }],
  ])('refuses %j', async (overrides) => {
    await expect(resolve(overrides)).rejects.toMatchObject({ status: 422 })
  })
})
