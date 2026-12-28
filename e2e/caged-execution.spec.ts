import { test, expect } from '@playwright/test'
import {
  createCagedPractice,
  teardownCagedPractice,
  type CagedPracticeFixture,
  openExecution,
} from './helpers/api'

// Execution for the `caged` ExerciseType (issue #431, ADR-0054): pressing
// "Empezar" used to render nothing at all — the plugin had no
// executionComponent registered. See specs/ui/caged-execution-component.spec.md.
test.describe('CAGED execution (issue #431)', () => {
  let fixture: CagedPracticeFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createCagedPractice(`E2E caged execution ${Date.now()}`)
    await openExecution(page, fixture.practiceId)
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
  })

  test.afterEach(async () => {
    await teardownCagedPractice(fixture)
  })

  test('Empezar renders the shape strip and a hidden-diagram placeholder, not an empty shell', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    const shapes = page.locator('.shape-chip')
    await expect(shapes).toHaveCount(2)
    await expect(shapes.nth(0)).toHaveText('C')
    await expect(shapes.nth(1)).toHaveText('A')
    await expect(shapes.nth(0)).toHaveClass(/active/)

    await expect(page.locator('.diagram-placeholder')).toBeVisible()
    await expect(page.locator('app-chord-diagram')).toHaveCount(0)
  })

  test('Pista reveals the diagram permanently, even after advancing to the next shape', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    await page.getByRole('button', { name: 'Pista' }).click()
    await expect(page.locator('app-chord-diagram')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Pista' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Siguiente' }).click()
    await expect(page.locator('.shape-chip').nth(1)).toHaveClass(/active/)
    await expect(page.locator('app-chord-diagram')).toBeVisible()
  })

  test('Siguiente cycles through the shapes and wraps back to the first', async ({ page }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()

    const shapes = page.locator('.shape-chip')
    await expect(shapes.nth(0)).toHaveClass(/active/)

    await page.getByRole('button', { name: 'Siguiente' }).click()
    await expect(shapes.nth(1)).toHaveClass(/active/)

    await page.getByRole('button', { name: 'Siguiente' }).click()
    await expect(shapes.nth(0)).toHaveClass(/active/)
  })

  test('Terminar ends the exercise and reveals the manual rating form', async ({ page }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()

    await page.getByRole('button', { name: 'Terminar' }).click()

    await expect(page.getByRole('button', { name: 'Terminar' })).toHaveCount(0)
    await expect(page.locator('.star-btn').first()).toBeVisible()
  })
})
