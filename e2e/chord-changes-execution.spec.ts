import { test, expect } from '@playwright/test'
import {
  createChordChangesQuickPracticeExercise,
  teardownChordChangesQuickPracticeExercise,
  type ChordChangesQuickPracticeFixture,
} from './helpers/api'

// Coverage for issue #540: chord_changes execution used to get stuck on its
// own preparation screen (chord-name chips only, no diagram) whenever
// started via Quick Practice — ngOnInit's async chord/fingering fetch
// stomped the phase a synchronous auto-start start() call had already set.
// Mirrors triad-changes-execution.spec.ts's "Quick Practice auto-start
// race" coverage for the same class of bug.

test.describe('Chord Changes execution — Quick Practice auto-start race (issue #540)', () => {
  let fixture: ChordChangesQuickPracticeFixture

  test.beforeEach(async () => {
    fixture = await createChordChangesQuickPracticeExercise(`E2E chord changes quick ${Date.now()}`)
  })

  test.afterEach(async () => {
    await teardownChordChangesQuickPracticeExercise(fixture)
  })

  test('the current chord and its fretboard diagram render immediately on auto-start, not stuck on the preparation screen', async ({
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

    // The bug: this stayed on the preparation screen (chip list only,
    // .chord-name/.chord-diagram never rendered) instead of reaching the
    // executing phase.
    await expect(page.locator('.chord-name')).toBeVisible()
    await expect(page.locator('.chord-diagram')).toBeVisible()

    // Drive to completion — teardown's archiveExercise() rejects an
    // exercise still part of a pending practice.
    await page.getByRole('button', { name: 'Terminar' }).click()
    await page.locator('.star-btn[aria-label="5"]').click()
    await page.getByRole('button', { name: 'Hecho' }).click()
    await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
  })
})
