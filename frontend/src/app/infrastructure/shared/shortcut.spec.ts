import { isShortcutBlocked } from './shortcut'

function pressOn(target: Element): KeyboardEvent {
  const e = new KeyboardEvent('keydown', { key: 'n' })
  Object.defineProperty(e, 'target', { value: target })
  return e
}

describe('isShortcutBlocked', () => {
  it('lets a key through outside fields', () => {
    expect(isShortcutBlocked(pressOn(document.body))).toBe(false)
  })

  it('blocks while typing in a field or in the rich text editor', () => {
    const editor = document.createElement('div')
    // jsdom does not compute isContentEditable
    Object.defineProperty(editor, 'isContentEditable', { value: true })

    expect(isShortcutBlocked(pressOn(document.createElement('input')))).toBe(true)
    expect(isShortcutBlocked(pressOn(document.createElement('textarea')))).toBe(true)
    expect(isShortcutBlocked(pressOn(editor))).toBe(true)
  })

  it('blocks a listener that sits inside inert content', () => {
    const paused = document.createElement('div')
    paused.setAttribute('inert', '')
    const host = paused.appendChild(document.createElement('div'))

    expect(isShortcutBlocked(pressOn(document.body), host)).toBe(true)
  })
})
