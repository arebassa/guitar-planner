import { test, expect } from '@playwright/test'
import {
  createScalesPractice,
  getFirstScaleWithFingering,
  teardownPracticeFixture,
  openExecution,
} from './helpers/api'

test.describe('Maximized Fretboard Sizing (issue #375)', () => {
  test('grows the fretboard diagram when maximized, and shrinks back when restored', async ({
    page,
  }) => {
    const { scaleId, scaleFingerId } = await getFirstScaleWithFingering()
    const fixture = await createScalesPractice(
      `E2E fretboard sizing ${Date.now()}`,
      scaleId,
      scaleFingerId,
    )
    try {
      await openExecution(page, fixture.practiceId)

      const svg = page.locator('svg').first()
      await expect(svg).toBeVisible()
      const normalWidth = Number(await svg.getAttribute('width'))
      expect(normalWidth).toBeGreaterThan(0)

      await page.getByRole('button', { name: 'Maximizar' }).click()

      await expect
        .poll(async () => Number(await svg.getAttribute('width')))
        .toBeGreaterThan(normalWidth)

      await page.getByRole('button', { name: 'Restaurar' }).click()

      await expect.poll(async () => Number(await svg.getAttribute('width'))).toBe(normalWidth)
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })
})
