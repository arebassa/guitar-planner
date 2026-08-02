import { test, expect } from '@playwright/test'
import {
  createTriadShapesPractice,
  teardownTriadShapesPractice,
  createTriadShapesQuickPracticeExercise,
  teardownTriadShapesQuickPracticeExercise,
  createTriadShapesMetronomePractice,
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

  test('the sequence loops seamlessly once it reaches the end, resetting the counter without ever going blank (issue #518)', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')

    // createTriadShapesPractice's drill has sequenceLength: 8 — click
    // through the whole first lap.
    for (let i = 2; i <= 8; i++) {
      await page.getByRole('button', { name: 'Siguiente' }).click()
      await expect(page.locator('.draw-counter')).toHaveText(`Tríada ${i}`)
    }

    // One more click runs past the end of the 8-item sequence — a fresh lap
    // begins immediately (no gap, no extra clicks needed), the counter
    // resets to 1, and content keeps rendering rather than going blank.
    await page.getByRole('button', { name: 'Siguiente' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')
    await expect(page.locator('.triad-name')).toHaveText('C Mayor')
    await expect(page.locator('.fretboard-section svg')).toBeVisible()
  })
})

// Coverage for issue #521 — a live toggle switches every fretboard marker's
// label between note names and interval-from-the-current-chord's-own-root.
test.describe('Triad Shapes execution — note/interval label toggle (issue #521)', () => {
  let fixture: TriadShapeDrillFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createTriadShapesPractice(`E2E triad shapes labels ${Date.now()}`)
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')
  })

  test.afterEach(async () => {
    await teardownTriadShapesPractice(fixture)
  })

  test('toggling Nota/Intervalo switches the visible marker labels live', async ({ page }) => {
    // Marker labels render inside a <g transform="..."> group — distinct
    // from the fret-number/string-name <text> elements, which render at the
    // svg's top level with no wrapping <g>.
    const markerLabels = async () =>
      (await page.locator('.fretboard-section svg g[transform] text').allTextContents()).map((t) =>
        t.trim(),
      )

    await expect.poll(async () => (await markerLabels()).sort()).toEqual(['C', 'E', 'G'])

    await page.getByRole('button', { name: 'Intervalo' }).click()
    await expect.poll(async () => (await markerLabels()).sort()).toEqual(['1', '3', '5'])

    await page.getByRole('button', { name: 'Nota' }).click()
    await expect.poll(async () => (await markerLabels()).sort()).toEqual(['C', 'E', 'G'])
  })
})

// Coverage for issue #522 — a live toggle switches the fretboard between
// showing only the active chord's markers ('Actual') and overlaying every
// chord in the current lap's sequence at once ('Secuencia').
test.describe('Triad Shapes execution — fretboard view scope toggle (issue #522)', () => {
  let fixture: TriadShapeDrillFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createTriadShapesPractice(`E2E triad shapes view scope ${Date.now()}`)
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')
  })

  test.afterEach(async () => {
    await teardownTriadShapesPractice(fixture)
  })

  test('toggling Actual/Secuencia keeps the exercise running without the fretboard going blank', async ({
    page,
  }) => {
    await expect(page.getByRole('button', { name: 'Actual' })).toHaveClass(/active/)

    await page.getByRole('button', { name: 'Secuencia' }).click()
    await expect(page.getByRole('button', { name: 'Secuencia' })).toHaveClass(/active/)
    await expect(page.locator('.fretboard-section svg')).toBeVisible()
    await expect(page.locator('.triad-name')).toHaveText('C Mayor')

    // Still advances normally with the sequence view active.
    await page.getByRole('button', { name: 'Siguiente' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 2')
    await expect(page.locator('.fretboard-section svg')).toBeVisible()

    await page.getByRole('button', { name: 'Actual' }).click()
    await expect(page.getByRole('button', { name: 'Actual' })).toHaveClass(/active/)
    await expect(page.locator('.triad-name')).toHaveText('C Mayor')
  })
})

// Coverage for issue #523 — metronome timer mode actually auto-advances now
// (it was never wired up before), using the Exercise's own bpm field.
test.describe('Triad Shapes execution — metronome timer mode (issue #523)', () => {
  let fixture: TriadShapeDrillFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createTriadShapesMetronomePractice(`E2E triad shapes metronome ${Date.now()}`)
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
  })

  test.afterEach(async () => {
    await teardownTriadShapesPractice(fixture)
  })

  test('advances automatically without any manual click, driven by the Exercise bpm', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')

    // 240 bpm, beatsPerShape 1 => a new chord every 250ms — no Siguiente
    // click anywhere in this test.
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 2', { timeout: 5000 })
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 3', { timeout: 5000 })
    await expect(page.locator('.fretboard-section svg')).toBeVisible()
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
