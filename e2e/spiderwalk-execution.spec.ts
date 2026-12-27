import { test, expect } from '@playwright/test'
import {
  createSpiderwalkPractice,
  teardownSpiderwalkPractice,
  type SpiderwalkDrillFixture,
  openExecution,
} from './helpers/api'

test.describe('Spiderwalk execution (issue #388, ADR-0050)', () => {
  let fixture: SpiderwalkDrillFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createSpiderwalkPractice(`E2E spiderwalk ${Date.now()}`)
    await openExecution(page, fixture.practiceId)
    await expect(page.locator('.tab-container-wrap svg').first()).toBeVisible({ timeout: 30_000 })
  })

  test.afterEach(async () => {
    await teardownSpiderwalkPractice(fixture)
  })

  test('renders the AlphaTab tablature and Empezar starts playback', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Terminar' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.getByRole('button', { name: 'Empezar' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
  })

  test('display-mode toggle switches between Tablatura, Pentagrama and Ambos', async ({ page }) => {
    const tabButton = page.getByRole('button', { name: 'Tablatura', exact: true })
    const scoreButton = page.getByRole('button', { name: 'Pentagrama', exact: true })
    const bothButton = page.getByRole('button', { name: 'Ambos', exact: true })

    await expect(tabButton).toHaveAttribute('aria-pressed', 'true')

    await scoreButton.click()
    await expect(scoreButton).toHaveAttribute('aria-pressed', 'true')
    await expect(tabButton).toHaveAttribute('aria-pressed', 'false')

    await bothButton.click()
    await expect(bothButton).toHaveAttribute('aria-pressed', 'true')
    await expect(scoreButton).toHaveAttribute('aria-pressed', 'false')
  })

  test('hides the tuning header and tempo marking to minimize space used', async ({ page }) => {
    const texts = await page.locator('.tab-container svg text').allTextContents()
    expect(texts.some((t) => t.includes('Tuning'))).toBe(false)
    expect(texts.some((t) => t.includes('='))).toBe(false)
  })

  test('the fretboard toggle shows and hides the fretboard diagram', async ({ page }) => {
    await expect(page.locator('.fretboard-section')).toHaveCount(0)

    await page.getByRole('button', { name: 'Mostrar mástil' }).click()
    await expect(page.locator('.fretboard-section svg').first()).toBeVisible()

    await page.getByRole('button', { name: 'Ocultar mástil' }).click()
    await expect(page.locator('.fretboard-section')).toHaveCount(0)
  })

  test('Terminar ends the exercise and reveals the manual rating form (not auto-evaluated)', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()

    await page.getByRole('button', { name: 'Terminar' }).click()

    await expect(page.getByRole('button', { name: 'Terminar' })).toHaveCount(0)
    await expect(page.locator('.star-btn').first()).toBeVisible()
  })
})
