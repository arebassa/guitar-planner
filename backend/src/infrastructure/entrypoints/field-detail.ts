/** Which field, and which position of a list, a validation error is about. */
export function fieldDetail(err: unknown): { field?: string; position?: number } {
  const { field, position } = (err ?? {}) as { field?: string; position?: number }
  return { ...(field && { field }), ...(position && { position }) }
}
