/**
 * Whether a document-level shortcut must leave a key press alone: the user is
 * typing (the notes editor is a contenteditable, issue #640), or the component
 * that listens sits inside paused, inert content (issue #639).
 */
export function isShortcutBlocked(e: KeyboardEvent, host?: Element): boolean {
  if (host?.closest('[inert]')) return true
  const target = e.target
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable === true)
  )
}
