import { test, expect } from '@playwright/test'
import {
  createFretboardNotesPractice,
  teardownFretboardNotesPractice,
  openExecution,
} from './helpers/api'

// Issue #642: with the automatic pulse, unanswered questions count and end the exercise.
test('unanswered pulses use up the question limit', async ({ page }) => {
  const fixture = await createFretboardNotesPractice(`E2E pulse limit ${Date.now()}`, {
    noteCount: 3,
    timer: { mode: 'beat_pulse', bpm: 120 },
  })
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()

    const results = page.locator('.results-card')
    await expect(results).toBeVisible({ timeout: 10_000 })
    await expect(results.locator('.result-value').nth(1)).toHaveText('3')
  } finally {
    await teardownFretboardNotesPractice(fixture)
  }
})
