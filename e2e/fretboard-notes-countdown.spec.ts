import { test, expect } from '@playwright/test'
import {
  createFretboardNotesPractice,
  teardownFretboardNotesPractice,
  openExecution,
} from './helpers/api'

// Issue #572: the per-question countdown never fired, and nothing stopped it
// while the practice was paused.
test('the question countdown counts a miss when it runs out, and waits while paused', async ({
  page,
}) => {
  const fixture = await createFretboardNotesPractice(`E2E countdown ${Date.now()}`, {
    timer: { mode: 'countdown', seconds: 2 },
  })
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar' }).click()

    const wrong = page.locator('.counter-value.wrong')
    await expect(wrong).toHaveText('1', { timeout: 4000 })

    await page.locator('app-exercise-execution-shell button:has(.pi-pause)').click()
    await expect(page.locator('app-exercise-execution-shell button:has(.pi-play)')).toBeVisible()
    const missed = await wrong.innerText()
    // Longer than a whole countdown: nothing may move while paused.
    await page.waitForTimeout(3000)
    await expect(wrong).toHaveText(missed)

    await page.locator('app-exercise-execution-shell button:has(.pi-play)').click()
    await expect(wrong).toHaveText(String(Number(missed) + 1), { timeout: 4000 })
  } finally {
    await teardownFretboardNotesPractice(fixture)
  }
})
