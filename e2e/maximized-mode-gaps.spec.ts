import { test, expect } from '@playwright/test'
import {
  createStrummingPractice,
  createFreePractice,
  createScalesPractice,
  getFirstScaleWithFingering,
  teardownPracticeFixture,
} from './helpers/api'

test.describe('Maximized Execution Mode gaps (issue #377)', () => {
  test('grows the strumming rhythm grid when maximized, and shrinks back when restored', async ({
    page,
  }) => {
    const fixture = await createStrummingPractice(`E2E strumming maximize ${Date.now()}`)
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)

      const cell = page.locator('.grid-cell').first()
      await expect(cell).toBeVisible()
      const normalHeight = await cell.evaluate((el) => el.getBoundingClientRect().height)

      await page.getByRole('button', { name: 'Maximizar' }).click()

      await expect
        .poll(async () => cell.evaluate((el) => el.getBoundingClientRect().height))
        .toBeGreaterThan(normalHeight)

      await page.getByRole('button', { name: 'Restaurar' }).click()

      await expect
        .poll(async () => cell.evaluate((el) => el.getBoundingClientRect().height))
        .toBe(normalHeight)
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })

  test('offers no Maximizar toggle for a free exercise (no visual content to enlarge)', async ({
    page,
  }) => {
    const fixture = await createFreePractice(`E2E free no-maximize ${Date.now()}`)
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)
      await page.getByRole('button', { name: 'Empezar' }).click()

      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Maximizar' })).toHaveCount(0)
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })

  test('auto-restores to normal size when Terminar reveals the rating form', async ({ page }) => {
    const { scaleId, scaleFingerId } = await getFirstScaleWithFingering()
    const fixture = await createScalesPractice(
      `E2E maximize auto-restore ${Date.now()}`,
      scaleId,
      scaleFingerId,
    )
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)
      await page.getByRole('button', { name: 'Empezar' }).click()

      await page.getByRole('button', { name: 'Maximizar' }).click()
      await expect(page.getByRole('button', { name: 'Restaurar' })).toBeVisible()

      await page.getByRole('button', { name: 'Terminar' }).click()

      // The rating form is now showing (Terminar was replaced by the
      // star-rating UI) and the view is no longer maximized — the floating
      // Restaurar button is gone and the normal header (with its own
      // Maximizar entry point) is back, even though this exercise type can
      // still be maximized in general.
      await expect(page.getByRole('button', { name: 'Restaurar' })).toHaveCount(0)
      await expect(page.locator('.star-btn').first()).toBeVisible()
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })
})
