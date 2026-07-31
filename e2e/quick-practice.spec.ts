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

  test('the "Practicar ahora" tooltip stays on one line, not a vertical single-letter stack, when squeezed near the viewport edge', async ({
    page,
  }) => {
    // Bug report: the tooltip on the rightmost row action (closest to the
    // viewport edge) rendered as a tall single-column stack of individual
    // letters instead of "Practicar ahora" on one line. Root cause:
    // PrimeNG's Tooltip computes an explicit pixel width for the overlay
    // based on available space near the target; when that squeezes below
    // the text's natural width, `.p-tooltip-text`'s default `white-space`
    // lets it wrap — repeatedly, since even a single word doesn't fit,
    // it wraps at nearly every character. `document.body.style.zoom`
    // reproduces the squeeze deterministically in a headless run (a
    // narrower real viewport, high page zoom, or just being the last
    // action in a full-width row can all trigger the same underlying
    // squeeze in a real browser).
    const suffix = Date.now()
    const fixture = await createQuickPracticeExercise(`E2E tooltip squeeze ${suffix}`)

    try {
      await page.goto('/practices/quick')

      const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
      await expect(row).toBeVisible()

      await page.evaluate(() => {
        document.body.style.zoom = '2'
      })

      await row.getByRole('button', { name: 'Practicar ahora' }).hover()
      const tooltip = page.locator('.p-tooltip').first()
      await expect(tooltip).toBeVisible()

      const box = await tooltip.boundingBox()
      // A single line of this text is ~35-40px tall unzoomed — the
      // bounding box reflects on-screen (zoomed) pixels, so ~2x that at
      // zoom:2. A vertical letter-per-line stack (the bug) comes out
      // several hundred px tall regardless — nowhere near this threshold.
      expect(box!.height).toBeLessThan(150)
    } finally {
      await teardownQuickPracticeExercise(fixture)
    }
  })
})
