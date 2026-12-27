/**
 * Time and limit settings an Exercise or Variation may override on top of the
 * library item it references (ADR-0080). An absent field is inherited; `null`,
 * where a field allows it, switches a limit off; any other value replaces it.
 */
export interface ConfigField {
  /** JSON Schema published by the Exercise type catalog. */
  readonly schema: Record<string, unknown>
  readonly accepts: (value: unknown) => boolean
}

export interface OverridableConfig {
  readonly fields: Readonly<Record<string, ConfigField>>
  /** Rules between fields stated together in one `overrides`. */
  readonly statedConflict?: (overrides: Record<string, unknown>) => string | null
  /** Drops inherited values that no longer apply to the resolved configuration. */
  readonly prune?: (config: Record<string, unknown>) => void
  /** Rules between fields, checked on the resolved configuration. */
  readonly conflict?: (config: Record<string, unknown>) => string | null
}

export type Config = Record<string, unknown>
export type ConfigSource = 'library' | 'exercise' | 'variation'

const isInteger = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max

export const integer = (min: number, max?: number): ConfigField => ({
  schema: { type: 'integer', minimum: min, ...(max !== undefined && { maximum: max }) },
  accepts: (value) => isInteger(value, min, max),
})

export const limit = (description: string): ConfigField => ({
  schema: { type: ['integer', 'null'], minimum: 1, description },
  accepts: (value) => value === null || isInteger(value, 1),
})

export const oneOf = (values: string[], description?: string): ConfigField => ({
  schema: { enum: values, ...(description && { description }) },
  accepts: (value) => values.includes(value as string),
})

export const subsetOf = (values: readonly (string | number)[]): ConfigField => ({
  schema: { type: 'array', items: { enum: values }, minItems: 1, uniqueItems: true },
  accepts: (value) =>
    Array.isArray(value) &&
    value.length > 0 &&
    new Set(value).size === value.length &&
    value.every((item) => values.includes(item)),
})

/** An object told apart by `mode`, each mode with at most one numeric setting. */
export const modes = (
  settings: Record<string, { name: string; min: number; max?: number } | null>,
): ConfigField => ({
  schema: {
    anyOf: Object.entries(settings).map(([mode, setting]) => ({
      type: 'object',
      required: setting ? ['mode', setting.name] : ['mode'],
      properties: {
        mode: { const: mode },
        ...(setting && {
          [setting.name]: {
            type: 'integer',
            minimum: setting.min,
            ...(setting.max !== undefined && { maximum: setting.max }),
          },
        }),
      },
    })),
  },
  accepts: (value) => {
    if (typeof value !== 'object' || value === null) return false
    const { mode, ...rest } = value as Config
    if (typeof mode !== 'string' || !Object.hasOwn(settings, mode)) return false
    const setting = settings[mode]
    if (!setting) return Object.keys(rest).length === 0
    return Object.keys(rest).length === 1 && isInteger(rest[setting.name], setting.min, setting.max)
  },
})

export const overridesSchema = (definition: OverridableConfig): Record<string, unknown> => ({
  type: 'object',
  description: 'Omit a field to inherit it. null, where allowed, means no limit.',
  additionalProperties: false,
  properties: Object.fromEntries(
    Object.entries(definition.fields).map(([name, field]) => [name, field.schema]),
  ),
})

const fail = (message: string): never => {
  throw Object.assign(new Error(message), { status: 422 })
}

/** The `overrides` of an Exercise or Variation payload, checked field by field. */
export function overridesOf(
  definition: OverridableConfig,
  payload: Record<string, unknown> | undefined,
): Config {
  const overrides = payload?.['overrides']
  if (overrides === undefined) return {}
  if (typeof overrides !== 'object' || overrides === null || Array.isArray(overrides)) {
    return fail('overrides must be an object')
  }
  for (const [name, value] of Object.entries(overrides)) {
    if (!Object.hasOwn(definition.fields, name)) fail(`overrides.${name} cannot be overridden`)
    if (!definition.fields[name]!.accepts(value)) fail(`overrides.${name} is not valid`)
  }
  const conflict = definition.statedConflict?.(overrides as Config)
  if (conflict) fail(conflict)
  return overrides as Config
}

/** Library values, then the Exercise's, then the Variation's (ADR-0080). */
export function resolveConfig(
  definition: OverridableConfig,
  library: Config,
  exercisePayload: Record<string, unknown> | undefined,
  variationPayload?: Record<string, unknown>,
): { config: Config; sources: Record<string, ConfigSource> } {
  const exercise = overridesOf(definition, exercisePayload)
  const variation = overridesOf(definition, variationPayload)
  const config: Config = {}
  const sources: Record<string, ConfigSource> = {}
  for (const name of Object.keys(definition.fields)) {
    const source = name in variation ? 'variation' : name in exercise ? 'exercise' : 'library'
    const value = { library, exercise, variation }[source][name]
    // A setting the library item does not have stays out until someone states it.
    if (value === undefined) continue
    sources[name] = source
    config[name] = value
  }
  definition.prune?.(config)
  for (const name of Object.keys(sources)) if (!(name in config)) delete sources[name]
  const conflict = definition.conflict?.(config)
  if (conflict) fail(conflict)
  return { config, sources }
}
