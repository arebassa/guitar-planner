import { test, expect } from '@playwright/test'
import {
  createChord,
  deleteChord,
  createStrummingPattern,
  deleteStrummingPattern,
  createChordProgression,
  deleteChordProgression,
  createScaleType,
  deleteScaleType,
} from './helpers/api'

// Every /library/* page's list-mode row now renders through the shared
// app-library-row-card component (issue #439, ADR-0060) — actions always
// visible, all with severity="secondary" by default (danger for delete),
// and the whole row navigates in addition to the explicit "Ver" button.
test.describe('Library row card (issue #439)', () => {
  test('action icon colors are uniform across pages that previously differed', async ({ page }) => {
    // strumming-patterns and chord-progressions' row actions used to be
    // missing severity="secondary", rendering their icons in the primary
    // (cyan) color instead of the muted gray every other page used — the
    // exact bug this component exists to make structurally impossible.
    const chord = await createChord(`E2E row card chord ${Date.now()}`)
    const pattern = await createStrummingPattern(`E2E row card pattern ${Date.now()}`)
    const progression = await createChordProgression(
      `E2E row card progression ${Date.now()}`,
      chord.id,
    )

    try {
      await page.goto('/library/chords')
      const chordRow = page.locator('app-library-row-card', { hasText: chord.name })
      const chordViewButton = chordRow.getByRole('button', { name: 'Ver' })
      const chordEditButton = chordRow.getByRole('button', { name: 'Editar' })
      await expect(chordViewButton).toBeVisible()
      const chordViewColor = await chordViewButton.evaluate((el) => getComputedStyle(el).color)
      const chordEditColor = await chordEditButton.evaluate((el) => getComputedStyle(el).color)

      // strumming-patterns' view/edit/duplicate buttons were all missing severity="secondary".
      await page.goto('/library/strumming-patterns')
      const patternRow = page.locator('app-library-row-card', { hasText: pattern.name })
      const patternViewButton = patternRow.getByRole('button', { name: 'Ver' })
      await expect(patternViewButton).toBeVisible()
      const patternViewColor = await patternViewButton.evaluate((el) => getComputedStyle(el).color)

      // chord-progressions' edit button specifically was missing severity="secondary".
      await page.goto('/library/chord-progressions')
      const progressionRow = page.locator('app-library-row-card', { hasText: progression.name })
      const progressionEditButton = progressionRow.getByRole('button', { name: 'Editar' })
      await expect(progressionEditButton).toBeVisible()
      const progressionEditColor = await progressionEditButton.evaluate(
        (el) => getComputedStyle(el).color,
      )

      expect(patternViewColor).toBe(chordViewColor)
      expect(progressionEditColor).toBe(chordEditColor)
    } finally {
      await deleteChordProgression(progression.id)
      await deleteStrummingPattern(pattern.id)
      await deleteChord(chord.id)
    }
  })

  test('clicking the row itself navigates to view, same as the explicit button', async ({
    page,
  }) => {
    const chord = await createChord(`E2E row card click ${Date.now()}`)

    try {
      await page.goto('/library/chords')
      const row = page.locator('app-library-row-card', { hasText: chord.name })
      await expect(row).toBeVisible()

      await row.click({ position: { x: 10, y: 10 } })
      await expect(page).toHaveURL(new RegExp(`/library/chords/${chord.id}$`))
    } finally {
      await deleteChord(chord.id)
    }
  })

  test('metaChips are hidden on mobile and visible on desktop', async ({ page }) => {
    const chord = await createChord(`E2E row card meta ${Date.now()}`, 3)

    try {
      await page.goto('/library/chords')
      const row = page.locator('app-library-row-card', { hasText: chord.name })
      await expect(row).toBeVisible()
      await expect(row.locator('.library-row-card__meta')).toBeVisible()

      await page.setViewportSize({ width: 375, height: 800 })
      await expect(row.locator('.library-row-card__meta')).toBeHidden()
    } finally {
      await deleteChord(chord.id)
    }
  })

  test('scale-types row click navigates to edit, not view — no detail page exists', async ({
    page,
  }) => {
    const scaleType = await createScaleType(`E2E row card type ${Date.now()}`)

    try {
      await page.goto('/library/scale-types')
      const row = page.locator('app-library-row-card', { hasText: scaleType.name })
      await expect(row).toBeVisible()

      await row.click({ position: { x: 10, y: 10 } })
      await expect(page).toHaveURL(new RegExp(`/library/scale-types/${scaleType.id}/edit$`))
    } finally {
      await deleteScaleType(scaleType.id)
    }
  })
})
