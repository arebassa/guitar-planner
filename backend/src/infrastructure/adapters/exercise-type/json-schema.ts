/** Small builders for the payload JSON Schemas the plugins publish. */
export type Schema = Record<string, unknown>

export const object = (required: string[], properties: Record<string, Schema>): Schema => ({
  type: 'object',
  required,
  properties,
})
export const version = (value: number): Schema => ({ const: value })
export const id = (description: string): Schema => ({ type: 'string', minLength: 1, description })
export const oneOfValues = (...values: string[]): Schema => ({ enum: values })
export const integer = (minimum: number, maximum?: number): Schema => ({
  type: 'integer',
  minimum,
  ...(maximum !== undefined && { maximum }),
})
export const array = (items: Schema, minItems = 0): Schema => ({ type: 'array', items, minItems })
export const nullableString: Schema = { type: ['string', 'null'] }

/** The placeholder an example uses where the id of a library item goes. */
export const exampleId = (kind: string): string => `<id of a ${kind}>`
