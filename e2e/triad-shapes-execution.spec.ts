import { test, expect } from '@playwright/test'
import {
  createTriadShapesPractice,
  teardownTriadShapesPractice,
  type TriadShapeDrillFixture,
} from './helpers/api'

// Coverage for issue #508 / ADR-0070: end-to-end triad_shapes execution —
// Empezar draws a triad from the pool, renders its fingering, Siguiente
// advances, Terminar ends the exercise.
test.describe('Triad Shapes execution (issue #508)', () => {
  let fixture: TriadShapeDrillFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createTriadShapesPractice(`E2E triad shapes ${Date.now()}`)
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
  })

  test.afterEach(async () => {
    await teardownTriadShapesPractice(fixture)
  })

  test('Empezar draws the only eligible triad, Siguiente advances the counter, Terminar reveals the manual rating form', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')
    await expect(page.locator('.triad-name')).toHaveText('C Mayor')
    await expect(page.locator('.triad-subtitle')).toHaveText('Cuerdas 4-3-2 · Raíz')
    await expect(page.locator('.fretboard-section svg')).toBeVisible()

    await page.getByRole('button', { name: 'Siguiente' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 2')
    await expect(page.locator('.triad-name')).toHaveText('C Mayor')

    await page.getByRole('button', { name: 'Terminar' }).click()

    await expect(page.getByRole('button', { name: 'Terminar' })).toHaveCount(0)
    await expect(page.locator('.star-btn').first()).toBeVisible()
  })
})
