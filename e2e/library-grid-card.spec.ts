import { test, expect } from '@playwright/test'
import { createChord, deleteChord } from './helpers/api'

// Every /library/* page's grid-mode card now renders through the shared
// app-library-grid-card component (issue #437, ADR-0059) — actions hidden
// until hover on desktop, always visible on mobile, and the whole card
// navigates to "view" in addition to the explicit button.
test.describe('Library grid card (issue #437)', () => {
  test('actions are hidden until hover on desktop, and the whole card navigates to view', async ({
    page,
  }) => {
    const chord = await createChord(`E2E grid card ${Date.now()}`)

    try {
      await page.goto('/library/chords')
      await page.getByRole('button', { name: 'Ver en cuadrícula' }).click()

      const card = page.locator('app-library-grid-card', { hasText: chord.name })
      await expect(card).toBeVisible()

      const actions = card.locator('.library-grid-card__actions')
      await expect(actions).toHaveCSS('opacity', '0')

      await card.hover()
      await expect(actions).toHaveCSS('opacity', '1')

      // Clicking the card itself (not a specific action button) navigates to view.
      await card.click({ position: { x: 10, y: 10 } })
      await expect(page).toHaveURL(new RegExp(`/library/chords/${chord.id}$`))
    } finally {
      await deleteChord(chord.id)
    }
  })

  test('actions are always visible on mobile, without hovering', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    const chord = await createChord(`E2E grid card mobile ${Date.now()}`)

    try {
      await page.goto('/library/chords')
      await page.getByRole('button', { name: 'Ver en cuadrícula' }).click()

      const card = page.locator('app-library-grid-card', { hasText: chord.name })
      await expect(card).toBeVisible()
      await expect(card.locator('.library-grid-card__actions')).toHaveCSS('opacity', '1')
    } finally {
      await deleteChord(chord.id)
    }
  })

  // Regression guard: the card height used to only be a min-height, so cards
  // with more projected content (e.g. a difficulty badge) rendered visibly
  // taller than plainer ones — the exact "no visual uniformity" bug reported
  // after this component shipped. Height is now fixed regardless of content.
  test('cards are the same fixed height regardless of how much content they show', async ({
    page,
  }) => {
    const suffix = Date.now()
    const plainChord = await createChord(`E2E grid card plain ${suffix}`)
    const richChord = await createChord(`E2E grid card rich ${suffix}`, 5)

    try {
      await page.goto('/library/chords')
      await page.getByRole('button', { name: 'Ver en cuadrícula' }).click()

      const plainCard = page.locator('app-library-grid-card', { hasText: plainChord.name })
      const richCard = page.locator('app-library-grid-card', { hasText: richChord.name })
      await expect(plainCard).toBeVisible()
      await expect(richCard).toBeVisible()

      const plainBox = await plainCard.boundingBox()
      const richBox = await richCard.boundingBox()
      expect(plainBox).not.toBeNull()
      expect(richBox).not.toBeNull()
      expect(richBox!.height).toBe(plainBox!.height)
    } finally {
      await deleteChord(plainChord.id)
      await deleteChord(richChord.id)
    }
  })
})
