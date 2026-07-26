import { test, expect } from '@playwright/test'
import {
  createCategory,
  createExercise,
  archiveCategory,
  archiveExercise,
  createChord,
  deleteChord,
} from './helpers/api'

// /exercises now renders through the same shared app-row-card/app-grid-card/
// app-index-shell as /library/* (issue #442, ADR-0061) — it had the exact
// same icon-color drift bug as issue #439, and gains a grid mode it never
// had. "Ver" doesn't navigate: it swaps the list/grid for an inline
// app-exercise-detail panel, no URL change.
test.describe('Exercises page cards (issue #442)', () => {
  test('action icon color matches /library/* pages', async ({ page }) => {
    const suffix = Date.now()
    const category = await createCategory(`E2E card color category ${suffix}`)
    const exercise = await createExercise({
      name: `E2E card color exercise ${suffix}`,
      type: 'free',
      categoryIds: [category.id],
    })
    const chord = await createChord(`E2E card color chord ${suffix}`)

    try {
      await page.goto('/library/chords')
      const chordViewButton = page
        .locator('app-row-card', { hasText: chord.name })
        .getByRole('button', { name: 'Ver' })
      await expect(chordViewButton).toBeVisible()
      const chordViewColor = await chordViewButton.evaluate((el) => getComputedStyle(el).color)

      await page.goto('/exercises')
      const exerciseViewButton = page
        .locator('app-row-card', { hasText: exercise.name })
        .getByRole('button', { name: 'Ver detalle' })
      await expect(exerciseViewButton).toBeVisible()
      const exerciseViewColor = await exerciseViewButton.evaluate(
        (el) => getComputedStyle(el).color,
      )

      expect(exerciseViewColor).toBe(chordViewColor)
    } finally {
      await deleteChord(chord.id)
      await archiveExercise(exercise.id)
      await archiveCategory(category.id)
    }
  })

  test('grid mode renders exercises, and clicking a card opens the detail panel without changing the URL', async ({
    page,
  }) => {
    const suffix = Date.now()
    const category = await createCategory(`E2E card grid category ${suffix}`)
    const exercise = await createExercise({
      name: `E2E card grid exercise ${suffix}`,
      type: 'free',
      categoryIds: [category.id],
    })

    try {
      await page.goto('/exercises')
      await page.getByRole('button', { name: 'Ver en cuadrícula' }).click()

      const card = page.locator('app-grid-card', { hasText: exercise.name })
      await expect(card).toBeVisible()

      await card.click({ position: { x: 10, y: 10 } })

      await expect(page.locator('app-exercise-detail .detail-title')).toHaveText(exercise.name)
      await expect(page).toHaveURL(/\/exercises$/)
    } finally {
      await archiveExercise(exercise.id)
      await archiveCategory(category.id)
    }
  })

  test('a favorite exercise shows a star next to its name, a plain one does not', async ({
    page,
  }) => {
    const suffix = Date.now()
    const category = await createCategory(`E2E card flags category ${suffix}`)
    const favorite = await createExercise({
      name: `E2E card favorite exercise ${suffix}`,
      type: 'free',
      categoryIds: [category.id],
      favorite: true,
    })
    const plain = await createExercise({
      name: `E2E card plain exercise ${suffix}`,
      type: 'free',
      categoryIds: [category.id],
      favorite: false,
    })

    try {
      await page.goto('/exercises')

      const favoriteRow = page.locator('app-row-card', { hasText: favorite.name })
      await expect(favoriteRow).toBeVisible()
      await expect(favoriteRow.locator('.row-card__title-icon')).toHaveCount(1)

      const plainRow = page.locator('app-row-card', { hasText: plain.name })
      await expect(plainRow).toBeVisible()
      await expect(plainRow.locator('.row-card__title-icon')).toHaveCount(0)
    } finally {
      await archiveExercise(favorite.id)
      await archiveExercise(plain.id)
      await archiveCategory(category.id)
    }
  })

  // No E2E test for [dimmed]="ex.archived" rendering: reachable only by
  // enabling "Mostrar archivados", but that toggle is dead in the app today
  // for reasons unrelated to this migration — ExercisesPageComponent.load()
  // calls exerciseService.getAll({}) with no `archived` param, and the
  // backend (database-exercise.adapter.ts) treats "no archived param" as
  // `archived: false`, so archived exercises are never fetched into
  // allExercises() in the first place; the toggle has nothing to reveal.
  // Confirmed directly against the API (archiving itself works fine).
  // Pre-existing, out of scope here — dimmed's actual rendering is already
  // covered by app-row-card/app-grid-card's own unit tests.
})
