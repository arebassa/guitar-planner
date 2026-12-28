import { test, expect } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createGuitarProPractice, teardownPracticeFixture, openExecution } from './helpers/api'

// Issues #648, #649: the execution screen on a phone.
const __dirname = path.dirname(fileURLToPath(import.meta.url))

test('at 390 px the header leaves the title clear and every control fits', async ({ page }) => {
  const fixture = await createGuitarProPractice(
    `E2E mobile ${Date.now()}`,
    path.join(__dirname, 'fixtures/12-bar-blues.gp'),
    '12-bar-blues.gp',
  )
  try {
    await page.setViewportSize({ width: 390, height: 844 })
    await openExecution(page, fixture.practiceId)

    const header = (await page.locator('.execution-header').boundingBox())!
    for (const button of await page.locator('.execution-header__actions button').all()) {
      const box = (await button.boundingBox())!
      expect(box.y + box.height).toBeLessThanOrEqual(header.y + header.height)
    }
    const title = (await page.locator('.exercise-shell__title').boundingBox())!
    expect(title.y).toBeGreaterThanOrEqual(header.y + header.height)

    for (const name of ['Mapa de calor', 'Ajustes de vista']) {
      const box = (await page.getByRole('button', { name }).boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(390)
    }
  } finally {
    await teardownPracticeFixture(fixture)
  }
})
