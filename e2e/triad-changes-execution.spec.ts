import { test, expect } from '@playwright/test'
import {
  createTriadChangesPractice,
  teardownTriadChangesPractice,
  createTriadChangesClosestPractice,
  createTriadChangesQuickPracticeExercise,
  teardownTriadChangesQuickPracticeExercise,
  type TriadDrillFixture,
  type TriadDrillQuickPracticeFixture,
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

  test('the sequence loops seamlessly once it reaches the end, resetting the counter without ever going blank (issue #519)', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')

    // createTriadChangesPractice's drill has sequenceLength: 8 — click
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
test.describe('Triad Changes execution — note/interval label toggle (issue #521)', () => {
  let fixture: TriadDrillFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createTriadChangesPractice(`E2E triad changes labels ${Date.now()}`)
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')
  })

  test.afterEach(async () => {
    await teardownTriadChangesPractice(fixture)
  })

  test('toggling Nota/Intervalo switches the visible marker labels live', async ({ page }) => {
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

// Coverage for issue #510 — 'closest' inversionMode applies a voice-leading
// rule: each round picks whichever of the 3 candidate inversions sits
// nearest on the fretboard to the previous round's position, instead of
// jumping to an arbitrary one.
test.describe('Triad Changes execution — closest inversion mode (issue #510)', () => {
  let fixture: TriadDrillFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createTriadChangesClosestPractice(`E2E triad closest ${Date.now()}`)
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
  })

  test.afterEach(async () => {
    await teardownTriadChangesPractice(fixture)
  })

  test('keeps the fretboard position of successive shapes within a reasonable distance round to round', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.fretboard-section svg')).toBeVisible()

    // Since issue #520 the diagram itself is a stable, full-neck view (fixed
    // fretFrom-fretTo, always 6 strings) — it no longer crops a window around
    // the current chord, so the fret-number labels are the same every round
    // and can't be used to infer position anymore. Read each marker's own
    // <g transform="translate(x,y)"> instead: x is monotonic in fret, so the
    // average marker x is an equally valid "how far up the neck" proxy.
    async function averageMarkerX(): Promise<number> {
      const transforms = await page
        .locator('.fretboard-section svg g[transform]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('transform')))
      const xs = transforms.map((t) => Number(t!.match(/translate\(([-\d.]+),/)![1]))
      return xs.reduce((sum, x) => sum + x, 0) / xs.length
    }

    const positions: number[] = []
    for (let round = 0; round < 8; round++) {
      positions.push(await averageMarkerX())
      await page.getByRole('button', { name: 'Siguiente' }).click()
      await expect(page.locator('.draw-counter')).toHaveText(`Tríada ${round + 2}`)
    }

    // Skip the first transition (round 0 -> 1): round 0 always falls back to
    // the 'root' inversion regardless of what follows, so it carries no
    // voice-leading guarantee of its own. Threshold: 9 frets' worth of the
    // 'md' preset's own fretSpacing (40px/fret, the default/non-maximized size).
    for (let i = 2; i < positions.length; i++) {
      const jump = Math.abs(positions[i]! - positions[i - 1]!)
      expect(jump).toBeLessThanOrEqual(9 * 40)
    }
  })
})

// Coverage for issue #522 — a live toggle switches the fretboard between
// showing only the active chord's markers ('Actual') and overlaying every
// chord in the current lap's sequence at once ('Secuencia'). Uses the
// closest-mode fixture (6 degrees x 4 string sets) so the 12-item sequence
// almost certainly contains more than one distinct chord, giving Secuencia
// mode strictly more markers than Actual's fixed 3.
test.describe('Triad Changes execution — fretboard view scope toggle (issue #522)', () => {
  let fixture: TriadDrillFixture

  test.beforeEach(async ({ page }) => {
    fixture = await createTriadChangesClosestPractice(`E2E triad changes view scope ${Date.now()}`)
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.draw-counter')).toHaveText('Tríada 1')
  })

  test.afterEach(async () => {
    await teardownTriadChangesPractice(fixture)
  })

  test('Secuencia mode overlays every chord in the current lap, showing more markers than Actual mode', async ({
    page,
  }) => {
    const markerCount = () => page.locator('.fretboard-section svg g[transform]').count()

    const actualCount = await markerCount()
    expect(actualCount).toBe(3)

    await page.getByRole('button', { name: 'Secuencia' }).click()
    await expect.poll(markerCount).toBeGreaterThan(actualCount)

    await page.getByRole('button', { name: 'Actual' }).click()
    await expect.poll(markerCount).toBe(actualCount)
  })
})

// Regression coverage: Quick Practice (ADR-0067) auto-starts the exercise
// the instant its execution component is created, with no user click to
// give the component's own async drill/scale/shapes fetch time to resolve
// first — a Template-generated practice (above) always has that time.
// Before the fix, this raced start() ahead of the fetch and the exercise
// content never rendered — only the exec-shell chrome showed.
test.describe('Triad Changes execution — Quick Practice auto-start race (bugfix)', () => {
  let fixture: TriadDrillQuickPracticeFixture

  test.beforeEach(async () => {
    fixture = await createTriadChangesQuickPracticeExercise(`E2E triad changes quick ${Date.now()}`)
  })

  test.afterEach(async () => {
    await teardownTriadChangesQuickPracticeExercise(fixture)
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
    await expect(page.locator('.triad-roman')).toHaveText('I')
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
