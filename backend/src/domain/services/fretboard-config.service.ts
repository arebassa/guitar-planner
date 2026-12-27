import { CHROMATIC_NOTES, type ChromaticNote } from '../model/fretboard-drill.entity.js'
import { FRETBOARD_NOTES_CONFIG } from '../model/fretboard-notes-config.js'
import { findPreset, type FretboardPreset } from '../model/fretboard-presets.js'
import {
  ALL_STRINGS,
  noteAt,
  zoneField,
  zonePositions,
  type FretRange,
  type NoteFilter,
  type Position,
  type Zone,
} from '../model/fretboard-zone.js'
import {
  overridesOf,
  resolveConfig,
  type Config,
  type ConfigSource,
} from '../model/overridable-config.js'
import type { ChordFingeringRepository } from '../ports/chord-fingering.repository.js'
import type {
  CustomPreset,
  FretboardPresetRepository,
  PresetKind,
} from '../ports/fretboard-preset.repository.js'
import type { ScaleRepository } from '../ports/scale.repository.js'

/** Library items a fretboard configuration may point at. */
export interface FretboardSources {
  presets?: Pick<FretboardPresetRepository, 'findById'>
  scales?: Pick<ScaleRepository, 'findById'>
  chordFingerings?: Pick<ChordFingeringRepository, 'findByChordId'>
}

const fail = (message: string): never => {
  throw Object.assign(new Error(message), { status: 422 })
}

const NATURALS = CHROMATIC_NOTES.filter((n) => !n.includes('#'))

async function notesOf(filter: NoteFilter, sources: FretboardSources): Promise<ChromaticNote[]> {
  switch (filter.kind) {
    case 'all':
      return [...CHROMATIC_NOTES]
    case 'natural':
      return NATURALS
    case 'altered':
      return CHROMATIC_NOTES.filter((n) => n.includes('#'))
    case 'notes':
      return CHROMATIC_NOTES.filter((n) => filter.notes.includes(n))
    case 'scale': {
      const scale = await sources.scales?.findById(filter.scaleId)
      if (!scale) return fail('noteFilter.scaleId does not match any scale')
      const root = CHROMATIC_NOTES.indexOf(scale.root)
      const notes = new Set(scale.scaleType.intervals.map((i) => CHROMATIC_NOTES[(root + i) % 12]))
      return CHROMATIC_NOTES.filter((n) => notes.has(n))
    }
    case 'chord': {
      const fingerings = (await sources.chordFingerings?.findByChordId(filter.chordId)) ?? []
      const notes = new Set(
        fingerings.flatMap((f) =>
          f.fingeringData.strings.flatMap((state, i) =>
            state.type === 'muted'
              ? []
              : [noteAt({ string: i + 1, fret: state.type === 'open' ? 0 : state.fret })],
          ),
        ),
      )
      if (notes.size === 0) return fail('noteFilter.chordId has no fingering to take notes from')
      return CHROMATIC_NOTES.filter((n) => notes.has(n))
    }
  }
}

/** What a preset of one's own may set. */
const PRACTICE_SETTINGS = [
  'timer',
  'noteCount',
  'endCondition',
  'onTimeUp',
  'answerMode',
  'onWrongAnswer',
]

/** What an Exercise starts from when a preview or a preset names no drill. */
export const WHOLE_NECK: Config = {
  fretFrom: 0,
  fretTo: 12,
  strings: ALL_STRINGS,
  allowedNotes: [...CHROMATIC_NOTES],
  noteCount: null,
  timer: { mode: 'free' },
  answerMode: { mode: 'all_chromatic' },
  onWrongAnswer: 'auto_advance',
}

export type PresetView = (FretboardPreset | (CustomPreset & Config)) & { factory: boolean }

export const presetView = ({ definition, ...preset }: CustomPreset): PresetView =>
  ({
    ...preset,
    factory: false,
    ...(preset.kind === 'zone' ? { zone: definition } : { settings: definition }),
  }) as PresetView

/** A custom preset is checked the way it will be used: resolved over the whole neck. */
export async function validatePresetDefinition(
  kind: PresetKind,
  definition: unknown,
): Promise<unknown> {
  if (kind === 'zone') {
    if (!zoneField.accepts(definition)) fail('zone is not valid')
    await resolveFretboardConfig(WHOLE_NECK, { overrides: { zone: definition } }, undefined)
    return definition
  }
  const settings = (definition ?? {}) as Config
  const names = typeof definition === 'object' ? Object.keys(settings) : []
  if (names.length === 0 || names.some((name) => !PRACTICE_SETTINGS.includes(name))) {
    fail(`settings must state some of: ${PRACTICE_SETTINGS.join(', ')}`)
  }
  await resolveFretboardConfig(WHOLE_NECK, { overrides: settings }, undefined)
  return settings
}

async function presetDefinition(
  kind: PresetKind,
  id: string,
  sources: FretboardSources,
): Promise<unknown> {
  const factory = findPreset(kind, id)
  if (factory) return factory.kind === 'zone' ? factory.zone : factory.settings
  const custom = await sources.presets?.findById(id)
  if (custom?.kind !== kind) return fail(`${kind}PresetId does not match any ${kind} preset`)
  return custom.definition
}

/** Turns presets and note filters into the plain fields of one level. */
async function expand(overrides: Config, sources: FretboardSources): Promise<Config> {
  const practiceId = overrides['practicePresetId'] as string | undefined
  const expanded: Config = {
    ...(practiceId && ((await presetDefinition('practice', practiceId, sources)) as Config)),
    ...overrides,
  }
  const zoneId = overrides['zonePresetId'] as string | undefined
  if (zoneId) {
    if (overrides['zone']) fail('State zone or zonePresetId, not both')
    expanded['zone'] = await presetDefinition('zone', zoneId, sources)
  }
  const filter = overrides['noteFilter'] as NoteFilter | undefined
  if (filter) {
    if (overrides['allowedNotes']) fail('State noteFilter or allowedNotes, not both')
    expanded['allowedNotes'] = await notesOf(filter, sources)
  }
  return expanded
}

/**
 * The settings of a fretboard_notes exercise and the positions it may ask
 * about (ADR-0081). Preview, generation and the API all come through here.
 */
export async function resolveFretboardConfig(
  drill: Config,
  exercisePayload: Record<string, unknown> | undefined,
  variationPayload: Record<string, unknown> | undefined,
  librarySources: FretboardSources = {},
): Promise<{ config: Config; sources: Record<string, ConfigSource> }> {
  const levels = [
    await expand(overridesOf(FRETBOARD_NOTES_CONFIG, exercisePayload), librarySources),
    await expand(overridesOf(FRETBOARD_NOTES_CONFIG, variationPayload), librarySources),
  ]
  // `expand` has already validated them; presets would not pass statedConflict.
  const { config, sources } = resolveConfig(
    { ...FRETBOARD_NOTES_CONFIG, statedConflict: undefined },
    drill,
    { overrides: levels[0] },
    { overrides: levels[1] },
  )
  delete config['noteFilter']
  delete sources['noteFilter']

  const zoneLevel = levels.reduce(
    (found, level, i) => (level['zone'] === undefined ? found : i),
    -1,
  )
  if (zoneLevel >= 0 && !levels[zoneLevel]!['zonePresetId']) delete config['zonePresetId']
  const positions = eligiblePositions(config, zoneLevel >= 0 ? levels.slice(zoneLevel) : null)
  if (positions.length === 0) {
    fail('No position is left to ask about: check the zone, the exclusions and the note filter')
  }

  const zone = config['zone'] as Zone | undefined
  if (zone) {
    const frets = positions.map((p) => p.fret)
    config['fretFrom'] = Math.min(...frets)
    config['fretTo'] = Math.max(...frets)
    config['strings'] = ALL_STRINGS.filter((s) => positions.some((p) => p.string === s))
    config['visibleFrets'] ??= { from: 0, to: Math.max(12, config['fretTo'] as number) }
  }
  const visible = config['visibleFrets'] as FretRange | undefined
  if (visible && positions.some((p) => p.fret < visible.from || p.fret > visible.to)) {
    fail('visibleFrets must contain every position that can be asked')
  }
  return { config: { ...config, positions }, sources }
}

/**
 * Without a zone, the drill's strings × frets. With one, its positions, narrowed
 * by strings and frets stated at its level or above.
 */
function eligiblePositions(config: Config, fromZoneUp: Config[] | null): Position[] {
  const allowed = config['allowedNotes'] as ChromaticNote[]
  const base = fromZoneUp
    ? zonePositions(config['zone'] as Zone)
    : zonePositions({
        include: [
          {
            strings: config['strings'] as number[],
            frets: [{ from: config['fretFrom'] as number, to: config['fretTo'] as number }],
          },
        ],
      })
  const stated = <T>(name: string) =>
    [...(fromZoneUp ?? [])].reverse().find((level) => level[name] !== undefined)?.[name] as
      | T
      | undefined
  const strings = stated<number[]>('strings') ?? ALL_STRINGS
  const fretFrom = stated<number>('fretFrom') ?? 0
  const fretTo = stated<number>('fretTo') ?? Infinity
  return base.filter(
    (p) =>
      strings.includes(p.string) &&
      p.fret >= fretFrom &&
      p.fret <= fretTo &&
      allowed.includes(noteAt(p)),
  )
}
