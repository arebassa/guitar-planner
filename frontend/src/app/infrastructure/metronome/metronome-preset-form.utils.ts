import { FormControl, FormGroup, Validators } from '@angular/forms'
import type {
  CellSound,
  MetronomeBeat,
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
