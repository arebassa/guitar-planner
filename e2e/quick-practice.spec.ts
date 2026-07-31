import { test, expect } from '@playwright/test'
import { createQuickPracticeExercise, teardownQuickPracticeExercise } from './helpers/api'

// Quick Practice (issue #492, ADR-0067) is the one feature in this app that
// can safely drive a Practice all the way to completion in E2E: unlike every
// other exercise-type fixture (see helpers/api.ts's note on why there is no
// startPractice()/completePractice() helper), a Quick Practice is created
// already in_progress and is deliberately exempt from the "only one active
// Practice" rule — so it can never collide with a developer's own real,
// concurrent session on this shared dev stack.
test.describe('Quick Practice (issue #492, ADR-0067)', () => {
  test('launches from /practices/quick, completes with a rating, and auto-returns with no Finalizar step', async ({
    page,
  }) => {
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E quick practice ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await expect(row).toBeVisible()
      await row.getByRole('button', { name: 'Practicar ahora' }).click()

      const dialog = page.getByRole('dialog')
      await expect(dialog.getByText('¿Cuánto quieres practicar?')).toBeVisible()
      await expect(dialog.getByText(fixture.exerciseName)).toBeVisible()
      await dialog.getByRole('button', { name: '5 min', exact: true }).click()
      await dialog.getByRole('button', { name: 'Empezar' }).click()

      await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)
      await expect(page.locator('.exercise-shell__title')).toHaveText(fixture.exerciseName)

      // ADR-0067: the practice-level "abandon early" controls (Finalizar /
      // Completar práctica) must never appear for a Quick Practice — only
      // one exercise exists, so there is nothing to abandon early into.
      await expect(page.getByRole('button', { name: 'Finalizar' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Completar práctica' })).toHaveCount(0)

      // A 5-minute preset is 'timed' — the countdown shows normally, same
      // as any Template-generated exercise.
      await expect(page.locator('.exercise-shell__timer')).toBeVisible()

      await page.getByRole('button', { name: 'Empezar' }).click()
      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Finalizar' })).toHaveCount(0)

      await page.getByRole('button', { name: 'Terminar' }).click()
      await page.locator('.star-btn[aria-label="5"]').click()
      await page.getByRole('button', { name: 'Hecho' }).click()

      // registerExecution() auto-completes the Practice (no rating dialog,
      // no manual Finalizar) and returns straight to the listing.
      await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })

  test('an indefinite duration shows no countdown, and Saltar still auto-completes back to the listing', async ({
    page,
  }) => {
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E quick practice indefinite ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await row.getByRole('button', { name: 'Practicar ahora' }).click()

      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: 'Sin límite' }).click()
      await dialog.getByRole('button', { name: 'Empezar' }).click()

      await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)
      await expect(page.locator('.exercise-shell__title')).toHaveText(fixture.exerciseName)

      // ADR-0067: 'indefinite' shows no countdown at all, timed or not started.
      await expect(page.locator('.exercise-shell__timer')).toHaveCount(0)

      await page.getByRole('button', { name: 'Saltar' }).click()

      await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })
})
