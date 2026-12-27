import { CHROMATIC_NOTES, type ChromaticNote } from './fretboard-drill.entity.js'
import type { ConfigField } from './overridable-config.js'

/*
 * Practice zones (ADR-0081). String 1 is the highest pitched, fret 0 the open
 * string. A zone is the union of its `include` selectors minus its `exclude`
 * ones; a single position is a selector with one string and one fret.
 */

export interface Position {
  string: number
  fret: number
}

export type FretSelection = number | { from: number; to: number }

export interface ZoneSelector {
  /** All six when omitted. */
  strings?: number[]
  /** 0 to 12 when omitted. */
  frets?: FretSelection[]
}

export interface Zone {
  include: ZoneSelector[]
  exclude?: ZoneSelector[]
}

export const NOTE_FILTER_KINDS = ['all', 'natural', 'altered', 'notes', 'scale', 'chord'] as const

export type NoteFilter =
  | { kind: 'all' | 'natural' | 'altered' }
  | { kind: 'notes'; notes: ChromaticNote[] }
  | { kind: 'scale'; scaleId: string }
  | { kind: 'chord'; chordId: string }

export interface FretRange {
  from: number
  to: number
}

export const ALL_STRINGS = [1, 2, 3, 4, 5, 6]
export const LAST_FRET = 22
const DEFAULT_FRETS: FretSelection[] = [{ from: 0, to: 12 }]
/** E B G D A E, as pitch classes, for strings 1 to 6. */
const OPEN_PITCH = [4, 11, 7, 2, 9, 4]

export const noteAt = ({ string, fret }: Position): ChromaticNote =>
  CHROMATIC_NOTES[(OPEN_PITCH[string - 1]! + fret) % 12]!

function selected({ strings = ALL_STRINGS, frets = DEFAULT_FRETS }: ZoneSelector): Position[] {
  const expanded = frets.flatMap((f) =>
    typeof f === 'number' ? [f] : Array.from({ length: f.to - f.from + 1 }, (_, i) => f.from + i),
  )
  return strings.flatMap((string) => expanded.map((fret) => ({ string, fret })))
}

const key = ({ string, fret }: Position) => `${string}:${fret}`

/** Every position once, ordered by string and fret. */
export function zonePositions(zone: Zone): Position[] {
  const excluded = new Set((zone.exclude ?? []).flatMap(selected).map(key))
  const positions = new Map(zone.include.flatMap(selected).map((p) => [key(p), p]))
  return [...positions.values()]
    .filter((p) => !excluded.has(key(p)))
    .sort((a, b) => a.string - b.string || a.fret - b.fret)
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isFret = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= LAST_FRET

const isRange = (value: unknown): value is FretRange =>
  isObject(value) &&
  Object.keys(value).length === 2 &&
  isFret(value['from']) &&
  isFret(value['to']) &&
  value['from'] <= value['to']

const isList = (value: unknown, item: (v: unknown) => boolean): boolean =>
  Array.isArray(value) && value.length > 0 && value.every(item)

function isSelector(value: unknown): boolean {
  if (!isObject(value)) return false
  const { strings, frets, ...rest } = value
  if (Object.keys(rest).length > 0 || (strings === undefined && frets === undefined)) return false
  if (strings !== undefined && !isList(strings, (s) => ALL_STRINGS.includes(s as number))) {
    return false
  }
  return frets === undefined || isList(frets, (f) => isFret(f) || isRange(f))
}

const fretSchema = { type: 'integer', minimum: 0, maximum: LAST_FRET }
const rangeSchema = {
  type: 'object',
  required: ['from', 'to'],
  additionalProperties: false,
  properties: { from: fretSchema, to: fretSchema },
}
const selectorSchema = {
  type: 'object',
  additionalProperties: false,
  minProperties: 1,
  properties: {
    strings: { type: 'array', items: { enum: ALL_STRINGS }, minItems: 1 },
    frets: { type: 'array', items: { anyOf: [fretSchema, rangeSchema] }, minItems: 1 },
  },
}

export const zoneField: ConfigField = {
  schema: {
    type: 'object',
    description:
      'Positions to be asked: the include selectors minus the exclude ones. String 1 is the highest, fret 0 the open string; a selector defaults to every string and frets 0 to 12. strings, fretFrom and fretTo stated at the same level or above restrict it.',
    required: ['include'],
    additionalProperties: false,
    properties: {
      include: { type: 'array', items: selectorSchema, minItems: 1 },
      exclude: { type: 'array', items: selectorSchema },
    },
    examples: [
      { include: [{ strings: [3, 4], frets: [{ from: 0, to: 12 }] }] },
      {
        include: [
          { strings: [4], frets: [7] },
          { strings: [3], frets: [9] },
          { strings: [2], frets: [6] },
          { strings: [5], frets: [8] },
        ],
      },
      { include: [{ frets: [{ from: 5, to: 9 }] }], exclude: [{ strings: [6], frets: [9] }] },
    ],
  },
  accepts: (value) => {
    if (!isObject(value)) return false
    const { include, exclude, ...rest } = value
    if (Object.keys(rest).length > 0 || !isList(include, isSelector)) return false
    return exclude === undefined || (Array.isArray(exclude) && exclude.every(isSelector))
  },
}

export const noteFilterField: ConfigField = {
  schema: {
    description:
      'Which notes of the zone are asked. It replaces allowedNotes; do not state both at once.',
    anyOf: [
      {
        type: 'object',
        required: ['kind'],
        properties: { kind: { enum: ['all', 'natural', 'altered'] } },
      },
      {
        type: 'object',
        required: ['kind', 'notes'],
        properties: {
          kind: { const: 'notes' },
          notes: { type: 'array', items: { enum: CHROMATIC_NOTES }, minItems: 1 },
        },
      },
      {
        type: 'object',
        required: ['kind', 'scaleId'],
        properties: { kind: { const: 'scale' }, scaleId: { type: 'string' } },
      },
      {
        type: 'object',
        required: ['kind', 'chordId'],
        properties: { kind: { const: 'chord' }, chordId: { type: 'string' } },
      },
    ],
  },
  accepts: (value) => {
    if (!isObject(value)) return false
    const { kind, ...rest } = value
    const only = (name: string) => Object.keys(rest).length === 1 && name in rest
    if (kind === 'all' || kind === 'natural' || kind === 'altered') {
      return Object.keys(rest).length === 0
    }
    if (kind === 'notes') {
      return (
        only('notes') &&
        isList(rest['notes'], (n) => (CHROMATIC_NOTES as readonly string[]).includes(n as string))
      )
    }
    if (kind === 'scale') return only('scaleId') && typeof rest['scaleId'] === 'string'
    return kind === 'chord' && only('chordId') && typeof rest['chordId'] === 'string'
  },
}

export const visibleFretsField: ConfigField = {
  schema: {
    ...rangeSchema,
    description:
      'Frets drawn on screen, which may be more than the ones asked about. With a zone it defaults to 0-12 or further.',
  },
  accepts: (value) => isRange(value) && value.from < value.to,
}
