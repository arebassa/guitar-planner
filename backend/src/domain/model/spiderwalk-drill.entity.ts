export const EXECUTION_TECHNIQUES = [
  'hammer_on',
  'pull_off',
  'alternate_picking',
  'free_picking',
] as const

export type ExecutionTechnique = (typeof EXECUTION_TECHNIQUES)[number]

export interface SpiderwalkStep {
  readonly finger: number // 1-4
  readonly fret: number // 0-22 (0 = open string), absolute value — no automatic transposition (ADR-0050)
  readonly string: number // 1-6 (app convention: 1 = high e, 6 = low E)
  readonly technique: ExecutionTechnique // required, explicit per step — no drill-level default (ADR-0050)
}

export interface SpiderwalkDrill {
  readonly id: string
  readonly name: string
  readonly steps: SpiderwalkStep[]
  readonly createdAt: Date
}

function fail(msg: string): never {
  throw Object.assign(new Error(msg), { status: 422 })
}

export function validateName(name: string | undefined): void {
  if (!name?.trim()) fail('Name is required')
}

/** Steps must be non-empty and every field within range (ADR-0050 — no
 *  automatic transposition, every value is authored explicitly). Every step
 *  requires its own explicit technique — there is no drill-level default to
 *  fall back to. */
export function validateSteps(steps: SpiderwalkStep[] | undefined): void {
  if (!steps?.length) fail('steps must be a non-empty array')
  for (const step of steps) {
    if (!Number.isInteger(step.finger) || step.finger < 1 || step.finger > 4) {
      fail('Each step.finger must be an integer between 1 and 4')
    }
    if (!Number.isInteger(step.fret) || step.fret < 0 || step.fret > 22) {
      fail('Each step.fret must be an integer between 0 and 22')
    }
    if (!Number.isInteger(step.string) || step.string < 1 || step.string > 6) {
      fail('Each step.string must be an integer between 1 and 6')
    }
    if (!(EXECUTION_TECHNIQUES as readonly string[]).includes(step.technique)) {
      fail('Each step.technique must be one of: ' + EXECUTION_TECHNIQUES.join(', '))
    }
  }
}
