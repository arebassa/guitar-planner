import { test, expect } from '@playwright/test'
import {
  createTriadChangesPractice,
  teardownTriadChangesPractice,
  type TriadDrillFixture,
} from './helpers/api'

// Coverage for issue #509 / ADR-0070: end-to-end triad_changes execution —
// Empezar draws the drill's only eligible degree, renders its fingering,
// Siguiente advances, Terminar ends the exercise.
test.describe('Triad Changes execution (issue #509)', () => {
  let fixture: TriadDrillFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createTriadChangesPractice(`E2E triad changes ${Date.now()}`)
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
  })

  test.afterEach(async () => {
    await teardownTriadChangesPractice(fixture)
  })

  test('Empezar draws the only eligible degree, Siguiente advances the counter, Terminar reveals the manual rating form', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')
    await expect(page.locator('.triad-roman')).toHaveText('I')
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
