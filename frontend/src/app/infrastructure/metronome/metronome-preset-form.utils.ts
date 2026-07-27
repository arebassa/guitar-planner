import { FormControl, FormGroup, Validators } from '@angular/forms'
import type {
  CellSound,
  MetronomeBeat,
  MetronomeCell,
  MetronomePresetMode,
  RampMode,
  RampTrigger,
} from '../../domain/metronome-preset'

export const TIME_SIGNATURE_OPTIONS = [
  { label: '2/4', value: '2/4' },
  { label: '3/4', value: '3/4' },
  { label: '4/4', value: '4/4' },
  { label: '5/4', value: '5/4' },
  { label: '6/8', value: '6/8' },
  { label: '7/8', value: '7/8' },
  { label: '9/8', value: '9/8' },
  { label: '12/8', value: '12/8' },
]

export const SUBDIVISION_OPTIONS = [
  { label: 'Negra', value: 1 },
  { label: 'Corchea', value: 2 },
  { label: 'Tresillo', value: 3 },
  { label: 'Semicorchea', value: 4 },
]

export const SOUND_OPTIONS: { label: string; value: Exclude<CellSound, 'silent'> }[] = [
  { label: 'Click', value: 'click' },
  { label: 'Beep', value: 'beep' },
  { label: 'Wood block', value: 'wood' },
  { label: 'Cowbell', value: 'cowbell' },
]

export const EVERY_PULSE_OPTIONS = [
  { label: 'Cada pulso', value: true },
  { label: 'Solo el primero', value: false },
]

export const RAMP_MODE_OPTIONS: { label: string; value: RampMode }[] = [
  { label: 'Techo', value: 'ceiling' },
  { label: 'Suelo', value: 'floor' },
  { label: 'Manual', value: 'manual' },
]

export const RAMP_TRIGGER_OPTIONS: { label: string; value: RampTrigger }[] = [
  { label: 'Compases', value: 'bars' },
  { label: 'Segundos', value: 'time' },
]

// Real-pulse grouping (ADR-0064) — compound signatures group by dotted pulse,
// not a flat eighth-note count (deliberately diverging from StrummingPattern's
// own flat convention — see ADR-0064). 7/8 defaults to a 2+2+3 grouping (3 pulses).
const BEATS_PER_BAR: Record<string, number> = {
  '2/4': 2,
  '3/4': 3,
  '4/4': 4,
  '5/4': 5,
  '6/8': 2,
  '9/8': 3,
  '12/8': 4,
  '7/8': 3,
}

export function beatsPerBar(ts: string): number {
  return BEATS_PER_BAR[ts] ?? 4
}

/** Default subdivisionCount per pulse when a timeSignature is (re)applied to
 *  a fresh/resized `beats[]` (issue #450) — compound meters default every
 *  pulse to 3 (a dotted-quarter's 3 eighths); 7/8's irregular 2+2+3 grouping
 *  defaults pulses 1-2 to 2, pulse 3 to 3; simple meters (2/4..5/4) default
 *  every pulse to 1 (a plain quarter, no subdivision). */
export function defaultSubdivisionCounts(timeSignature: string): number[] {
  const n = beatsPerBar(timeSignature)
  if (timeSignature === '7/8') return [2, 2, 3]
  if (timeSignature === '6/8' || timeSignature === '9/8' || timeSignature === '12/8') {
    return Array(n).fill(3)
  }
  return Array(n).fill(1)
}

/** The 9 states a single Advanced-mode cell cycles through on click, in
 *  order — mirrors StrummingPatternFormComponent's STROKE_CYCLE precedent,
 *  extended from 6 states (no per-cell timbre) to 9 (4 timbres × normal/accent,
 *  plus silence). */
export const SOUND_CYCLE: MetronomeCell[] = [
  { sound: 'silent', accent: false },
  { sound: 'click', accent: false },
  { sound: 'click', accent: true },
  { sound: 'beep', accent: false },
  { sound: 'beep', accent: true },
  { sound: 'wood', accent: false },
  { sound: 'wood', accent: true },
  { sound: 'cowbell', accent: false },
  { sound: 'cowbell', accent: true },
]

const CELL_ICONS: Record<string, string> = {
  silent: '—',
  click: '•',
  'click!': '•!',
  beep: '♪',
  'beep!': '♪!',
  wood: '▪',
  'wood!': '▪!',
  cowbell: '◆',
  'cowbell!': '◆!',
}

export function cellKey(cell: MetronomeCell): string {
  return cell.sound + (cell.accent ? '!' : '')
}

export function cellIcon(cell: MetronomeCell): string {
  return CELL_ICONS[cellKey(cell)]
}

export const SOUND_LEGEND = SOUND_CYCLE.map((cell) => ({
  key: cellKey(cell),
  icon: cellIcon(cell),
  labelKey: 'metronome_preset.legend.' + cellKey(cell).replace('!', '_accent'),
}))

/** Builds the canonical `beats[]` shape from the Basic editor's 4 controls
 *  (ADR-0064) — only cell (pulse 0, subdivision 0) can ever be accented in
 *  Basic mode; non-sounding pulses collapse to a single silent cell. */
export function beatsFromBasic(
  timeSignature: string,
  everyPulse: boolean,
  subdivisionCount: number,
  sound: Exclude<CellSound, 'silent'>,
  accentFirst: boolean,
): MetronomeBeat[] {
  const n = beatsPerBar(timeSignature)
  return Array.from({ length: n }, (_, pulseIndex) => {
    if (pulseIndex !== 0 && !everyPulse) {
      return { subdivisionCount: 1, cells: [{ sound: 'silent' as const, accent: false }] }
    }
    return {
      subdivisionCount,
      cells: Array.from({ length: subdivisionCount }, (_, cellIndex) => ({
        sound,
        accent: pulseIndex === 0 && cellIndex === 0 && accentFirst,
      })),
    }
  })
}

/** Reverse of `beatsFromBasic` — returns null when `beats` isn't exactly
 *  representable by the 4 Basic controls (mixed subdivisions, per-cell sound
 *  variation, more than one accented cell...). Used both to repopulate the
 *  Basic editor when reopening a `mode: 'basic'` preset, and (issue #450) to
 *  detect a lossless advanced→basic collapse. */
export function basicFromBeats(beats: MetronomeBeat[]): {
  everyPulse: boolean
  subdivisionCount: number
  sound: Exclude<CellSound, 'silent'>
  accentFirst: boolean
} | null {
  if (beats.length === 0) return null
  const first = beats[0]
  if (first.cells.length !== first.subdivisionCount) return null
  if (first.cells.some((c) => c.sound === 'silent')) return null

  const sound = first.cells[0].sound as Exclude<CellSound, 'silent'>
  if (!first.cells.every((c) => c.sound === sound)) return null
  if (first.cells.some((c, i) => c.accent && i !== 0)) return null
  const accentFirst = first.cells[0].accent

  const rest = beats.slice(1)

  const allSilent = rest.every(
    (b) =>
      b.subdivisionCount === 1 &&
      b.cells.length === 1 &&
      b.cells[0].sound === 'silent' &&
      !b.cells[0].accent,
  )
  if (allSilent) {
    return { everyPulse: false, subdivisionCount: first.subdivisionCount, sound, accentFirst }
  }

  const allMatchFirst = rest.every(
    (b) =>
      b.subdivisionCount === first.subdivisionCount &&
      b.cells.length === first.subdivisionCount &&
      b.cells.every((c) => c.sound === sound && !c.accent),
  )
  if (!allMatchFirst) return null

  return { everyPulse: true, subdivisionCount: first.subdivisionCount, sound, accentFirst }
}

/** Cycles one Advanced-mode cell to the next `SOUND_CYCLE` entry. */
export function cycleCell(
  beats: MetronomeBeat[],
  pulseIndex: number,
  cellIndex: number,
): MetronomeBeat[] {
  const current = beats[pulseIndex].cells[cellIndex]
  const currentIndex = SOUND_CYCLE.findIndex((c) => cellKey(c) === cellKey(current))
  const next = SOUND_CYCLE[(currentIndex + 1) % SOUND_CYCLE.length]
  return beats.map((beat, i) =>
    i !== pulseIndex
      ? beat
      : { ...beat, cells: beat.cells.map((cell, j) => (j !== cellIndex ? cell : next)) },
  )
}

/** Resizes one pulse's subdivisionCount — trims cells from the end when
 *  shrinking, pads with silent cells when growing. Other pulses untouched. */
export function resizePulse(
  beats: MetronomeBeat[],
  pulseIndex: number,
  newCount: number,
): MetronomeBeat[] {
  return beats.map((beat, i) => {
    if (i !== pulseIndex) return beat
    const cells = Array.from(
      { length: newCount },
      (_, j) => beat.cells[j] ?? { sound: 'silent' as const, accent: false },
    )
    return { subdivisionCount: newCount, cells }
  })
}

/** Rebuilds `beats[]` to match a new timeSignature's beatsPerBar — keeps
 *  existing pulses (by index) that still exist, appends fresh
 *  default-subdivision silent pulses for any new ones, drops trailing
 *  pulses that no longer fit. */
export function resizeBar(beats: MetronomeBeat[], timeSignature: string): MetronomeBeat[] {
  const n = beatsPerBar(timeSignature)
  const defaults = defaultSubdivisionCounts(timeSignature)
  return Array.from({ length: n }, (_, i) => {
    if (i < beats.length) return beats[i]
    const subdivisionCount = defaults[i]
    return {
      subdivisionCount,
      cells: Array.from({ length: subdivisionCount }, () => ({
        sound: 'silent' as const,
        accent: false,
      })),
    }
  })
}

/** Best-effort collapse of an Advanced-mode `beats[]` that `basicFromBeats`
 *  couldn't represent losslessly — used for the confirmed advanced→basic
 *  mode switch (issue #450). Never returns null. */
export function approximateBasicFromBeats(beats: MetronomeBeat[]): {
  everyPulse: boolean
  subdivisionCount: number
  sound: Exclude<CellSound, 'silent'>
  accentFirst: boolean
} {
  const first = beats[0]
  const everyPulse = beats.slice(1).some((b) => b.cells.some((c) => c.sound !== 'silent'))

  const soundCounts = new Map<Exclude<CellSound, 'silent'>, number>()
  for (const beat of beats) {
    for (const cell of beat.cells) {
      if (cell.sound === 'silent') continue
      soundCounts.set(cell.sound, (soundCounts.get(cell.sound) ?? 0) + 1)
    }
  }
  let sound: Exclude<CellSound, 'silent'> = 'click'
  let max = 0
  for (const [s, count] of soundCounts) {
    if (count > max) {
      max = count
      sound = s
    }
  }

  return {
    everyPulse,
    subdivisionCount: first?.subdivisionCount ?? 1,
    sound,
    accentFirst: first?.cells[0]?.accent ?? false,
  }
}

export function createMetronomePresetFormControls() {
  return {
    name: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    mode: new FormControl<MetronomePresetMode>('basic', { nonNullable: true }),
    timeSignature: new FormControl('4/4', { validators: [Validators.required], nonNullable: true }),
    beats: new FormControl<MetronomeBeat[]>([], { nonNullable: true }),

    // Basic-mode-only controls — UI state, always translated to/from `beats`
    // (ADR-0064) — never sent to the backend as their own fields.
    basicEveryPulse: new FormControl(true, { nonNullable: true }),
    basicSubdivisionCount: new FormControl(1, { nonNullable: true }),
    basicSound: new FormControl<Exclude<CellSound, 'silent'>>('click', { nonNullable: true }),
    basicAccentFirst: new FormControl(true, { nonNullable: true }),

    rampEnabled: new FormControl(false, { nonNullable: true }),
    rampMode: new FormControl<RampMode>('ceiling', { nonNullable: true }),
    rampOffsetBpm: new FormControl<number | null>(20),
    startBpm: new FormControl<number | null>(60),
    maxBpm: new FormControl<number | null>(120),
    rampTrigger: new FormControl<RampTrigger>('bars', { nonNullable: true }),
    rampInterval: new FormControl<number | null>(4),
    rampIncrementBpm: new FormControl<number | null>(2),
  }
}

/** Mirrors the backend's `validateMetronomePresetRamp` — used to gate Guardar
 *  and drive the validation summary, since the Ramp fields' validity is
 *  conditional (no static Angular Validators can express it). */
export function rampValidationErrors(v: {
  rampEnabled: boolean
  rampMode: RampMode
  rampOffsetBpm: number | null
  startBpm: number | null
  maxBpm: number | null
  rampInterval: number | null
  rampIncrementBpm: number | null
}): {
  offsetRequired: boolean
  manualRequired: boolean
  intervalRequired: boolean
  incrementRequired: boolean
} {
  const offsetRequired =
    v.rampEnabled &&
    (v.rampMode === 'ceiling' || v.rampMode === 'floor') &&
    (v.rampOffsetBpm === null || v.rampOffsetBpm === undefined)
  const manualRequired =
    v.rampEnabled &&
    v.rampMode === 'manual' &&
    (v.startBpm == null || v.maxBpm == null || v.startBpm >= v.maxBpm)
  const intervalRequired =
    v.rampEnabled && (v.rampInterval === null || v.rampInterval === undefined)
  const incrementRequired =
    v.rampEnabled && (v.rampIncrementBpm === null || v.rampIncrementBpm === undefined)
  return { offsetRequired, manualRequired, intervalRequired, incrementRequired }
}

export function isRampValid(v: Parameters<typeof rampValidationErrors>[0]): boolean {
  const errors = rampValidationErrors(v)
  return (
    !errors.offsetRequired &&
    !errors.manualRequired &&
    !errors.intervalRequired &&
    !errors.incrementRequired
  )
}

export function extractMetronomePresetPayload(
  form: FormGroup<ReturnType<typeof createMetronomePresetFormControls>>,
) {
  const v = form.getRawValue()
  return {
    name: v.name.trim(),
    mode: v.mode,
    timeSignature: v.timeSignature,
    beats: v.beats,
    rampEnabled: v.rampEnabled,
    rampMode: v.rampEnabled ? v.rampMode : null,
    rampOffsetBpm: v.rampEnabled ? v.rampOffsetBpm : null,
    startBpm: v.rampEnabled ? v.startBpm : null,
    maxBpm: v.rampEnabled ? v.maxBpm : null,
    rampTrigger: v.rampEnabled ? v.rampTrigger : null,
    rampInterval: v.rampEnabled ? v.rampInterval : null,
    rampIncrementBpm: v.rampEnabled ? v.rampIncrementBpm : null,
  }
}
