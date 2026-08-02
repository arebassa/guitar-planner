import { test, expect } from '@playwright/test'
import {
  createTriadShapesPractice,
  teardownTriadShapesPractice,
  createTriadShapesQuickPracticeExercise,
  teardownTriadShapesQuickPracticeExercise,
  type TriadShapeDrillFixture,
  type TriadShapeDrillQuickPracticeFixture,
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

    // Issue #520: the diagram always shows all 6 strings and the drill's own
    // fretFrom-fretTo (here 0-22), not just the 3 strings of the current
    // chord's own stringSet (4-3-2 -> D, G, B only) cropped to its position.
    const svgTexts = (await page.locator('.fretboard-section svg text').allTextContents()).map(
      (t) => t.trim(),
    )
    expect(svgTexts).toContain('E')
    expect(svgTexts).toContain('e')
    expect(svgTexts).toContain('22')

    await page.getByRole('button', { name: 'Siguiente' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 2')
    await expect(page.locator('.triad-name')).toHaveText('C Mayor')

    await page.getByRole('button', { name: 'Terminar' }).click()

    await expect(page.getByRole('button', { name: 'Terminar' })).toHaveCount(0)
    await expect(page.locator('.star-btn').first()).toBeVisible()
  })
})

// Regression coverage: Quick Practice (ADR-0067) auto-starts the exercise
// the instant its execution component is created, with no user click to
// give the component's own async drill/shapes fetch time to resolve first —
// a Template-generated practice (above) always has that time, since the
// page renders well before the user manually clicks Empezar. Before the
// fix, this raced start() ahead of the fetch and the exercise content never
// rendered — only the exec-shell chrome (Terminar button, timer) showed.
test.describe('Triad Shapes execution — Quick Practice auto-start race (bugfix)', () => {
  let fixture: TriadShapeDrillQuickPracticeFixture

  test.beforeEach(async () => {
    fixture = await createTriadShapesQuickPracticeExercise(`E2E triad shapes quick ${Date.now()}`)
  })

  test.afterEach(async () => {
    await teardownTriadShapesQuickPracticeExercise(fixture)
  })

  test('the exercise content renders immediately on auto-start, not just the exec-shell chrome', async ({
    page,
  }) => {
    await page.goto('/practices/quick')

    const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
    await expect(row).toBeVisible()
    await row.getByRole('button', { name: 'Practicar ahora' }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: '5 min', exact: true }).click()
    await dialog.getByRole('button', { name: 'Empezar' }).click()

    await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)
    await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()

    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')
    await expect(page.locator('.triad-name')).toHaveText('C Mayor')
    await expect(page.locator('.fretboard-section svg')).toBeVisible()

    // Drive to completion — teardown's archiveExercise() rejects an
    // exercise still part of a pending practice, same as
    // quick-practice.spec.ts's own full flow.
    await page.getByRole('button', { name: 'Terminar' }).click()
    await page.locator('.star-btn[aria-label="5"]').click()
    await page.getByRole('button', { name: 'Hecho' }).click()
    await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
  })
})
