import { describe, it, expect, vi } from 'vitest'
import { ChordProgressionExerciseTypePlugin } from '../infrastructure/adapters/exercise-type/chord-progression-exercise-type.plugin.js'
import { ChordProgressionExerciseService } from '../domain/services/chord-progression-exercise.service.js'
import { validateLibraryReferences } from '../domain/services/exercise-reference.service.js'
import { UpdateStrummingPattern } from '../application/usecases/UpdateStrummingPattern.js'

const plugin = new ChordProgressionExerciseTypePlugin()

const CHORDS: Record<string, string> = { g: 'G', d: 'D', em: 'Em', c: 'C' }
const PATTERNS = {
  four: {
    id: 'four',
    name: 'Four',
    timeSignature: '4/4',
    subdivision: 'eighth',
    bars: 4,
    pattern: [],
  },
  eighths: {
    id: 'eighths',
    name: 'Eighths',
    timeSignature: '4/4',
    subdivision: 'sixteenth',
    bars: 1,
    pattern: [],
  },
  waltz: {
    id: 'waltz',
    name: 'Waltz',
    timeSignature: '3/4',
    subdivision: 'eighth',
    bars: 1,
    pattern: [],
  },
  jig: {
    id: 'jig',
    name: 'Jig',
    timeSignature: '6/8',
    subdivision: 'eighth',
    bars: 1,
    pattern: [],
  },
}
const variations: { name: string; payload: Record<string, unknown> }[] = []
const service = new ChordProgressionExerciseService(
  { findById: async (id: string) => (CHORDS[id] ? { id, name: CHORDS[id] } : null) } as never,
  {
    findById: async (id: string) => ({ id, label: 'Open', fingeringData: { strings: [] } }),
  } as never,
  { findById: async (id: string) => PATTERNS[id as keyof typeof PATTERNS] ?? null } as never,
  { findByExerciseId: async () => variations } as never,
)

/** The acceptance example: G G | D Em | C C | G D. */
const SONG = {
  version: 2,
  harmony: 'chords',
  chords: [
    { chordId: 'g', beats: 4 },
    { chordId: 'd', beats: 2, fingeringId: 'open' },
    { chordId: 'em', beats: 2 },
    { chordId: 'c', beats: 4 },
    { chordId: 'g', beats: 2 },
    { chordId: 'd', beats: 2 },
  ],
  strummingPatternRef: 'four',
}

describe('chord_progression by chords (ADR-0085)', () => {
  it('starts the example chords at 0, 4, 6, 8, 12 and 14 seconds at 60 BPM', async () => {
    const result = await service.describe(plugin.normalizePayload(SONG), undefined, 60)
    expect(result.entries.map((e) => e.startSeconds)).toEqual([0, 4, 6, 8, 12, 14])
    expect(result.totalBeats).toBe(16)
    expect(result.cycleSeconds).toBe(16)
  })

  it('takes 12 seconds per turn at 80 BPM, with the variation pattern', async () => {
    const result = await service.describe(SONG, { version: 1, strummingPatternId: 'eighths' }, 80)
    expect(result.cycleSeconds).toBe(12)
    expect(result.strummingPattern?.id).toBe('eighths')
  })

  it('counts each eighth of 6/8 as one pulse of the BPM', async () => {
    const result = await service.describe(
      {
        ...SONG,
        chords: [
          { chordId: 'g', beats: 6 },
          { chordId: 'd', beats: 3 },
        ],
        strummingPatternRef: 'jig',
      },
      undefined,
      90,
    )
    expect(result.entries.map((e) => e.startSeconds)).toEqual([0, 4])
    expect(result.cycleSeconds).toBe(6)
  })

  it('gives every appearance its own identity, repeated chords included', () => {
    const payload = plugin.normalizePayload({
      ...SONG,
      chords: [{ chordId: 'g' }, { chordId: 'g', beats: 6 }],
    })
    const [first, second] = payload['chords'] as { id: string; beats?: number }[]
    expect(first!.id).not.toBe(second!.id)
    expect(first!.beats).toBeUndefined()
    expect(second!.beats).toBe(6)
  })

  it('inherits beatsPerChord where a duration is omitted, and keeps the explicit ones', async () => {
    const result = await service.describe(
      {
        ...SONG,
        chords: [{ chordId: 'g' }, { chordId: 'd', beats: 6 }],
        overrides: { beatsPerChord: 3 },
      },
      undefined,
      60,
    )
    expect(result.entries.map((e) => [e.beats, e.beatsInherited])).toEqual([
      [3, true],
      [6, false],
    ])
  })

  it.each([
    [{ ...SONG, chords: [] }, 'chords', undefined],
    [{ ...SONG, chords: [{ chordId: 'g' }, { chordId: 'd', beats: 0 }] }, 'chords[1].beats', 2],
    [{ ...SONG, chords: [{ chordId: 'g', beats: 1.5 }] }, 'chords[0].beats', 1],
    [{ ...SONG, chords: [{ chordId: '' }] }, 'chords[0].chordId', 1],
    [{ ...SONG, degrees: [] }, 'degrees', undefined],
    [{ ...SONG, version: 1 }, 'version', undefined],
    [{ ...SONG, strummingPatternRef: '' }, 'strummingPatternRef', undefined],
  ])('refuses %j naming the field and position', (payload, field, position) => {
    try {
      plugin.validatePayload(payload)
      expect.unreachable()
    } catch (err) {
      expect(err).toMatchObject({ status: 422, field })
      expect((err as { position?: number }).position).toBe(position)
    }
  })

  it.each([
    ['chord', 'chords[1].chordId'],
    ['chord_fingering', 'chords[1].fingeringId'],
  ])('names the position of an unknown or foreign %s', async (kind, field) => {
    const library = {
      exists: async (k: string, id: string) => k !== kind || id !== 'bad',
    }
    const chords = [
      { chordId: 'g', fingeringId: null },
      kind === 'chord' ? { chordId: 'bad' } : { chordId: 'd', fingeringId: 'bad' },
    ]
    await expect(
      validateLibraryReferences(plugin.describe().references, { ...SONG, chords }, library),
    ).rejects.toMatchObject({ status: 422, field, position: 2 })
  })

  it.each([
    [{ version: 1, strummingPatternId: 'waltz' }, 'strummingPatternId'],
    [{ version: 1, overrides: { beatsPerChord: 2 } }, 'overrides.beatsPerChord'],
    [{ version: 1, key: 'H' }, 'key'],
  ])('refuses the variation %j', async (variation, field) => {
    await expect(service.validateVariation(SONG, variation)).rejects.toMatchObject({
      status: 422,
      field,
    })
  })

  it('refuses an exercise edit that its variations cannot follow', async () => {
    variations.push({ name: 'Fast', payload: { version: 1, strummingPatternId: 'eighths' } })
    await expect(
      service.validateExercise('x', { ...SONG, strummingPatternRef: 'waltz' }),
    ).rejects.toMatchObject({ status: 422 })
    variations.length = 0
  })

  it('freezes names, the chosen fingering, durations and the whole pattern', async () => {
    const frozen = await service.freeze(plugin.normalizePayload(SONG))
    expect(frozen.chords!.map((c) => c.name)).toEqual(['G', 'D', 'Em', 'C', 'G', 'D'])
    expect(frozen.chords![1]!.fingering).toMatchObject({ label: 'Open' })
    expect(frozen.chords![0]!.fingering).toBeNull()
    expect(frozen.strummingPattern).toEqual(PATTERNS.four)
  })

  it('reads a version 1 exercise, with the initial key of the variation first', async () => {
    const v1 = {
      version: 1,
      mode: 'minor',
      degrees: [{ degree: 1, quality: 'minor' }],
      strummingPatternRef: 'four',
      generationMode: 'fixed',
    }
    expect(() => plugin.validatePayload(v1)).not.toThrow()
    const frozen = await service.freeze(v1)
    expect(frozen.degrees).toEqual([{ degree: 1, quality: 'minor', beats: 4 }])
    expect(frozen.key).toBeUndefined()
    expect((await service.freeze({ ...v1, key: 'E' }, { version: 1, key: 'D' })).key).toBe('D')
  })

  it('keeps the time signature of a pattern in use', async () => {
    const repo = { findById: async () => PATTERNS.four, update: vi.fn() }
    const useCase = new UpdateStrummingPattern(
      repo as never,
      { hasActiveChordProgressionReferencingPattern: async () => true } as never,
      { usesStrummingPattern: async () => false } as never,
    )
    await expect(useCase.execute('four', { timeSignature: '3/4' })).rejects.toMatchObject({
      status: 409,
    })
  })
})
