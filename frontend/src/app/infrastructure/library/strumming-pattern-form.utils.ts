import { FormControl, FormGroup, Validators } from '@angular/forms'
import type { StrokeType, PatternCell } from '../../domain/strumming-pattern'

export interface GridCell {
  index: number
  beatLabel: string
  stroke: StrokeType | null
  isBeatStart: boolean
}

export const TIME_SIGNATURE_OPTIONS = [
  { label: '4/4', value: '4/4' },
  { label: '3/4', value: '3/4' },
  { label: '2/4', value: '2/4' },
  { label: '6/8', value: '6/8' },
]

export const SUBDIVISION_OPTIONS = [
  { label: '8ª', value: 'eighth' },
  { label: '16ª', value: 'sixteenth' },
]

export const GENERATION_MODE_OPTIONS = [
  { label: 'exercise.generation.fixed', value: 'fixed' },
  { label: 'exercise.generation.random', value: 'random' },
]

export const STROKE_LEGEND = [
  { stroke: 'down' as StrokeType, icon: '↓', labelKey: 'exercise.strumming.stroke.down' },
  { stroke: 'up' as StrokeType, icon: '↑', labelKey: 'exercise.strumming.stroke.up' },
  { stroke: 'muted' as StrokeType, icon: '✕', labelKey: 'exercise.strumming.stroke.muted' },
  {
    stroke: 'accent_down' as StrokeType,
    icon: '↓!',
    labelKey: 'exercise.strumming.stroke.accent_down',
  },
  {
    stroke: 'accent_up' as StrokeType,
    icon: '↑!',
    labelKey: 'exercise.strumming.stroke.accent_up',
  },
]

const STROKE_ICONS: Record<StrokeType, string> = {
  down: '↓',
  up: '↑',
  muted: '✕',
  accent_down: '↓!',
  accent_up: '↑!',
  rest: '—',
}

const STROKE_CYCLE: StrokeType[] = ['down', 'up', 'muted', 'accent_down', 'accent_up', 'rest']

export function beatsPerBar(ts: string): number {
  return ts === '6/8' ? 6 : parseInt(ts.split('/')[0], 10)
}

export function cellsPerBeat(sub: string): number {
  return sub === 'sixteenth' ? 4 : 2
}

export function cellsPerBar(ts: string, sub: string): number {
  return beatsPerBar(ts) * cellsPerBeat(sub)
}

export function buildBeatLabel(beatIndex: number, subdivIndex: number, sub: string): string {
  const beat = beatIndex + 1
  if (sub === 'sixteenth') return `${beat}${['', 'e', '+', 'a'][subdivIndex]}`
  return subdivIndex === 0 ? `${beat}` : `${beat}+`
}

export function computeGridCells(
  timeSignature: string,
  subdivision: string,
  bars: number,
  pattern: PatternCell[],
): GridCell[] {
  const bpb = beatsPerBar(timeSignature)
  const cpb = cellsPerBeat(subdivision)
  const total = bpb * cpb * bars
  return Array.from({ length: total }, (_, i) => {
    const posInBar = i % (bpb * cpb)
    const beatIndex = Math.floor(posInBar / cpb)
    const subdivIndex = posInBar % cpb
    const cell = pattern.find((c) => c.beat === i)
    return {
      index: i,
      beatLabel: buildBeatLabel(beatIndex, subdivIndex, subdivision),
      stroke: cell ? cell.stroke : null,
      isBeatStart: subdivIndex === 0,
    }
  })
}

export function toggleCell(index: number, currentPattern: PatternCell[]): PatternCell[] {
  const existing = currentPattern.find((c) => c.beat === index)
  if (!existing) return [...currentPattern, { beat: index, stroke: 'down' }]
  const next = STROKE_CYCLE[STROKE_CYCLE.indexOf(existing.stroke) + 1]
  if (!next) return currentPattern.filter((c) => c.beat !== index)
  return currentPattern.map((c) => (c.beat === index ? { ...c, stroke: next } : c))
}

export function strokeIcon(stroke: StrokeType | null): string {
  return stroke ? STROKE_ICONS[stroke] : ''
}

export function createStrummingPatternFormControls() {
  return {
    name: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    timeSignature: new FormControl('4/4', { validators: [Validators.required], nonNullable: true }),
    subdivision: new FormControl('sixteenth', {
      validators: [Validators.required],
      nonNullable: true,
    }),
    bars: new FormControl(1, { validators: [Validators.required], nonNullable: true }),
    generationMode: new FormControl('fixed', {
      validators: [Validators.required],
      nonNullable: true,
    }),
    pattern: new FormControl<PatternCell[]>([], { nonNullable: true }),
  }
}

export function extractStrummingPatternPayload(
  form: FormGroup<ReturnType<typeof createStrummingPatternFormControls>>,
) {
  const v = form.getRawValue()
  return {
    name: v.name.trim(),
    timeSignature: v.timeSignature,
    subdivision: v.subdivision,
    bars: v.bars,
    generationMode: v.generationMode,
    // Cells painted before the grid shrank stay in the control, unseen.
    pattern: v.pattern.filter((c) => c.beat < cellsPerBar(v.timeSignature, v.subdivision) * v.bars),
    randomConstraints: null,
  }
}
