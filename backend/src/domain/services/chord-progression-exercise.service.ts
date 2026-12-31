import {
  DEFAULT_BEATS_PER_CHORD,
  DEFAULT_PROGRESSION_BPM,
  HARMONY,
  harmonyOf,
  invalidField,
  type ChordEntry,
  type DegreeEntry,
} from '../model/chord-progression-exercise.js'
import type { StrummingPattern } from '../model/strumming-pattern.entity.js'
import type { ChordFingeringData } from '../model/chord-fingering.entity.js'
import type { ChordRepository } from '../ports/chord.repository.js'
import type { ChordFingeringRepository } from '../ports/chord-fingering.repository.js'
import type { StrummingPatternRepository } from '../ports/strumming-pattern.repository.js'
import type { VariationRepository } from '../ports/variation.repository.js'
import { isProgressionKey } from './degree-resolver.js'
import { strummingPatternIdOf } from './variation-strumming-pattern.service.js'

type Payload = Record<string, unknown>

export type FrozenPattern = Pick<
  StrummingPattern,
  'id' | 'name' | 'timeSignature' | 'subdivision' | 'bars' | 'pattern'
>

export interface FrozenChordEntry extends ChordEntry {
  beats: number
  name: string
  fingering: { label: string; fingeringData: ChordFingeringData } | null
}

/** What a Planned Exercise keeps, so that later edits don't reach it. */
export interface FrozenProgression {
  [key: string]: unknown
  version: 2
  harmony: string
  mode?: string
  degrees?: (DegreeEntry & { beats: number })[]
  chords?: FrozenChordEntry[]
  /** Initial key of the degrees; absent means C major or A minor. */
  key?: string
  strummingPatternRef: string
  strummingPattern: FrozenPattern | null
  config: { beatsPerChord: number }
}

export function beatsPerChordOf(payload?: Payload, variation?: Payload): number {
  const read = (p?: Payload) => (p?.['overrides'] as { beatsPerChord?: number })?.beatsPerChord
  return read(variation) ?? read(payload) ?? DEFAULT_BEATS_PER_CHORD
}

export function patternIdOf(payload?: Payload, variation?: Payload): string | null {
  const own = payload?.['strummingPatternRef']
  return strummingPatternIdOf(variation) ?? (typeof own === 'string' && own ? own : null)
}

export class ChordProgressionExerciseService {
  constructor(
    private readonly chords: ChordRepository,
    private readonly fingerings: ChordFingeringRepository,
    private readonly patterns: StrummingPatternRepository,
    private readonly variations: VariationRepository,
  ) {}

  /** A Variation changes the pattern, the initial key or the tempo, never the harmony. */
  async validateVariation(payload: Payload | undefined, variation: Payload | undefined) {
    if (!variation) return
    const key = variation['key']
    if (key !== undefined && key !== null && key !== '' && !isProgressionKey(key)) {
      throw invalidField('key', `unknown key "${String(key)}"`)
    }
    const overrides = variation['overrides'] as { beatsPerChord?: unknown } | undefined
    if (harmonyOf(payload) === HARMONY.CHORDS && overrides?.beatsPerChord !== undefined) {
      throw invalidField(
        'overrides.beatsPerChord',
        'the chords and their durations belong to the exercise, not to a variation',
      )
    }
    const alternate = strummingPatternIdOf(variation)
    if (!alternate) return
    const pattern = await this.patterns.findById(alternate)
    if (!pattern) throw invalidField('strummingPatternId', 'no strumming pattern with that id')
    await this.assertSameTimeSignature(payload, pattern)
  }

  /** An edited Exercise must still agree with its Variations. */
  async validateExercise(exerciseId: string, payload: Payload): Promise<void> {
    for (const variation of await this.variations.findByExerciseId(exerciseId)) {
      try {
        await this.validateVariation(payload, variation.payload)
      } catch (err) {
        const message = err instanceof Error ? err.message : 'invalid'
        throw invalidField(`variation "${variation.name}"`, message)
      }
    }
  }

  private async assertSameTimeSignature(payload: Payload | undefined, pattern: StrummingPattern) {
    const baseId = patternIdOf(payload)
    const base = baseId ? await this.patterns.findById(baseId) : null
    if (base && base.timeSignature !== pattern.timeSignature) {
      throw invalidField(
        'strummingPatternId',
        `"${pattern.name}" is ${pattern.timeSignature} but the exercise pattern is ${base.timeSignature}; both must share the time signature`,
      )
    }
  }

  /** The effective sequence, pattern and initial key of an Exercise or Variation. */
  async freeze(payload: Payload, variation?: Payload): Promise<FrozenProgression> {
    const harmony = harmonyOf(payload)
    const beatsPerChord = beatsPerChordOf(payload, variation)
    const patternId = patternIdOf(payload, variation)
    const pattern = patternId ? await this.patterns.findById(patternId) : null
    if (pattern) await this.assertSameTimeSignature(payload, pattern)

    const frozen: FrozenProgression = {
      version: 2,
      harmony,
      strummingPatternRef: patternId ?? '',
      strummingPattern: pattern && {
        id: pattern.id,
        name: pattern.name,
        timeSignature: pattern.timeSignature,
        subdivision: pattern.subdivision,
        bars: pattern.bars,
        pattern: pattern.pattern,
      },
      config: { beatsPerChord },
    }

    if (harmony === HARMONY.CHORDS) {
      frozen.chords = await this.freezeChords(
        (payload['chords'] ?? []) as ChordEntry[],
        beatsPerChord,
      )
      return frozen
    }

    frozen.mode = payload['mode'] as string
    frozen.degrees = ((payload['degrees'] ?? []) as DegreeEntry[]).map((d) => ({
      ...d,
      beats: d.beats ?? beatsPerChord,
    }))
    const key = [variation?.['key'], payload['key']].find(isProgressionKey)
    if (key) frozen.key = key
    return frozen
  }

  private async freezeChords(
    entries: ChordEntry[],
    beatsPerChord: number,
  ): Promise<FrozenChordEntry[]> {
    return Promise.all(
      entries.map(async (entry, index) => {
        const chord = await this.chords.findById(entry.chordId)
        if (!chord) {
          throw invalidField(`chords[${index}].chordId`, 'no chord with that id', index)
        }
        const fingering = entry.fingeringId
          ? await this.fingerings.findById(entry.fingeringId)
          : null
        return {
          ...entry,
          beats: entry.beats ?? beatsPerChord,
          name: chord.name,
          fingering: fingering && {
            label: fingering.label,
            fingeringData: fingering.fingeringData,
          },
        }
      }),
    )
  }

  /** What `freeze` gives plus where each appearance starts, for a check before scheduling. */
  async describe(
    payload: Payload,
    variation: Payload | undefined,
    tempo: number | null | undefined,
  ) {
    const frozen = await this.freeze(payload, variation)
    const bpm = tempo ?? DEFAULT_PROGRESSION_BPM
    const own = (payload[frozen.harmony === HARMONY.CHORDS ? 'chords' : 'degrees'] ?? []) as {
      beats?: number
    }[]
    let startBeat = 0
    const entries = (frozen.chords ?? frozen.degrees ?? []).map((entry, index) => {
      const { fingering, ...rest } = entry as Partial<FrozenChordEntry> & { beats: number }
      const described = {
        position: index + 1,
        ...rest,
        ...(fingering !== undefined && { fingeringLabel: fingering?.label ?? null }),
        beatsInherited: own[index]?.beats === undefined,
        startBeat,
        startSeconds: (startBeat * 60) / bpm,
      }
      startBeat += entry.beats
      return described
    })
    return {
      harmony: frozen.harmony,
      ...(frozen.harmony === HARMONY.DEGREES && {
        mode: frozen.mode,
        key: frozen.key ?? (frozen.mode === 'minor' ? 'A' : 'C'),
      }),
      bpm,
      totalBeats: startBeat,
      cycleSeconds: (startBeat * 60) / bpm,
      strummingPattern: frozen.strummingPattern,
      entries,
    }
  }
}
