import type { Zone, ZoneSelector } from './fretboard-zone.js'
import type { ConfigField } from './overridable-config.js'

/*
 * Factory presets (ADR-0081). They live in code: stable ids, nothing to seed
 * and nobody can edit them. Zone presets say where to practise, practice
 * presets how, and any of one kind combines with any of the other.
 */

export interface ZonePreset {
  id: string
  kind: 'zone'
  name: string
  description: string
  zone: Zone
}

export interface PracticePreset {
  id: string
  kind: 'practice'
  name: string
  description: string
  settings: Record<string, unknown>
}

export type FretboardPreset = ZonePreset | PracticePreset

const zone = (
  id: string,
  name: string,
  description: string,
  ...include: ZoneSelector[]
): ZonePreset => ({ id: `zone-${id}`, kind: 'zone', name, description, zone: { include } })

const frets = (from: number, to: number): ZoneSelector => ({ frets: [{ from, to }] })

const ZONES: ZonePreset[] = [
  zone('full', 'Mástil completo', 'Trastes 0 a 12, con cuerdas al aire.', frets(0, 12)),
  zone('full-fretted', 'Mástil sin cuerdas al aire', 'Trastes 1 a 12.', frets(1, 12)),
  zone('open', 'Posición abierta', 'Trastes 0 a 4.', frets(0, 4)),
  zone('low', 'Zona baja', 'Trastes 1 a 5.', frets(1, 5)),
  zone('middle', 'Zona media', 'Trastes 5 a 9.', frets(5, 9)),
  zone('high', 'Zona alta', 'Trastes 8 a 12.', frets(8, 12)),
  zone('bass', 'Cuerdas graves', 'Cuerdas 4, 5 y 6.', { strings: [4, 5, 6] }),
  zone('treble', 'Cuerdas agudas', 'Cuerdas 1, 2 y 3.', { strings: [1, 2, 3] }),
  zone('central', 'Cuerdas centrales', 'Cuerdas 3 y 4.', { strings: [3, 4] }),
  zone('roots', 'Cuerdas de fundamentales', 'Cuerdas 5 y 6.', { strings: [5, 6] }),
  zone('marked-frets', 'Trastes de referencia', 'Trastes 3, 5, 7, 9 y 12.', {
    frets: [3, 5, 7, 9, 12],
  }),
  zone('unmarked-frets', 'Trastes sin marcador', 'Trastes 1, 2, 4, 6, 8, 10 y 11.', {
    frets: [1, 2, 4, 6, 8, 10, 11],
  }),
  ...[1, 2, 3, 4, 5, 6].map((string) =>
    zone(`string-${string}`, `Cuerda ${string}`, `Solo la cuerda ${string}, trastes 0 a 12.`, {
      strings: [string],
    }),
  ),
]

const practice = (
  id: string,
  name: string,
  description: string,
  settings: Record<string, unknown>,
): PracticePreset => ({ id: `practice-${id}`, kind: 'practice', name, description, settings })

const unlimited = (seconds: number | null) => ({
  timer: seconds ? { mode: 'countdown', seconds } : { mode: 'free' },
  noteCount: null,
  endCondition: 'time',
  onTimeUp: 'stop',
})

const PRACTICES: PracticePreset[] = [
  practice('explore', 'Exploración', 'Sin límites; termina cuando quieras.', {
    timer: { mode: 'free' },
    noteCount: null,
    endCondition: 'free',
  }),
  practice(
    'learn',
    'Aprendizaje',
    'Sin límite por respuesta, lo que dure el bloque.',
    unlimited(null),
  ),
  practice('consolidate', 'Consolidación', '8 segundos por respuesta.', unlimited(8)),
  practice('fluency', 'Fluidez inicial', '5 segundos por respuesta.', unlimited(5)),
  practice('fluency-advanced', 'Fluidez avanzada', '3 segundos por respuesta.', unlimited(3)),
  practice('automatic', 'Automatización', '2 segundos por respuesta.', unlimited(2)),
  practice('evaluate', 'Evaluación', '30 preguntas sin límite de tiempo.', {
    timer: { mode: 'free' },
    noteCount: 30,
    endCondition: 'count',
  }),
  practice('evaluate-quick', 'Evaluación rápida', '30 preguntas de 3 segundos.', {
    timer: { mode: 'countdown', seconds: 3 },
    noteCount: 30,
    endCondition: 'first',
    onTimeUp: 'stop',
  }),
]

export const FRETBOARD_PRESETS: readonly FretboardPreset[] = [...ZONES, ...PRACTICES]

export const findPreset = <K extends FretboardPreset['kind']>(
  kind: K,
  id: string,
): Extract<FretboardPreset, { kind: K }> | undefined =>
  FRETBOARD_PRESETS.find((p) => p.kind === kind && p.id === id) as
    | Extract<FretboardPreset, { kind: K }>
    | undefined

/** A factory or custom preset id; which ones exist is checked on resolution. */
export const presetReference = (
  kind: FretboardPreset['kind'],
  description: string,
): ConfigField => ({
  schema: {
    type: 'string',
    description: `${description} A factory or custom id from GET /fretboard/presets.`,
    examples: FRETBOARD_PRESETS.filter((p) => p.kind === kind).map((p) => p.id),
  },
  accepts: (value) => typeof value === 'string' && value.length > 0,
})
