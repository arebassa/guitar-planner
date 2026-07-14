import { test, expect } from '@playwright/test'

// Regression guard: the chord pool used to render as full-width "giant white
// cards" instead of the intended small chip-like grid (see the chord-fingering
// card's :host { width: 72px }). No API setup needed — this only exercises the
// create form's own client-side rendering, nothing is ever saved.
const CHORD_NAMES = ['G', 'C', 'D', 'Em', 'Am', 'F']

test('chord_changes create form: chord pool renders as small ~72px cards wrapping into rows', async ({
  page,
}) => {
  await page.goto('/exercises/new/chord_changes')

  // The placeholder only shows while zero chords are selected — PrimeNG
  // clears it the moment the first chip is added — so the input must be
  // targeted by its stable id, not by placeholder text, from the 2nd chord on.
  const chordInput = page.locator('#field-chords input[role="combobox"]')
  await expect(chordInput).toBeVisible()

  const cards = page.locator('.chord-pool-list app-chord-fingering-card')

  for (const [i, name] of CHORD_NAMES.entries()) {
    await chordInput.click()
    await chordInput.fill(name)
    // Matched by visible text, not accessible name: the app sets each
    // suggestion's aria-label to the raw Chord object (a pre-existing a11y
    // bug, out of scope here), so every option's accessible name is the
    // literal string "[object Object]" rather than the chord name.
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const option = page.locator('.p-autocomplete-option', { hasText: new RegExp(`^${escaped}$`) })
    await expect(option).toBeVisible()
    await option.click()
    // Wait for the selection to actually land (a new card appears) before
    // the next iteration re-queries the input.
    await expect(cards).toHaveCount(i + 1)
  }

  const pool = page.locator('.chord-pool-list')
  await expect(pool).toBeVisible()
  await expect(cards).toHaveCount(CHORD_NAMES.length)

  const firstBox = await cards.first().boundingBox()
  expect(firstBox).not.toBeNull()
  // ~72px per the component's :host width — not a full-width card.
  expect(firstBox!.width).toBeGreaterThan(60)
  expect(firstBox!.width).toBeLessThan(90)

  const layout = await pool.evaluate((el) => {
    const style = getComputedStyle(el)
    return { display: style.display, flexDirection: style.flexDirection, flexWrap: style.flexWrap }
  })
  expect(layout.display).toBe('flex')
  expect(layout.flexDirection).toBe('row')
  expect(layout.flexWrap).toBe('wrap')
})
