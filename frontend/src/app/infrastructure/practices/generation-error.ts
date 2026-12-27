/** A Template with nothing available is refused (422) and deserves its own explanation. */
export function generationErrorKey(error: unknown, fallback: string): string {
  return (error as { status?: number }).status === 422 ? 'calendar.empty_template_error' : fallback
}
