import { test, expect } from '@playwright/test'
import {
  createFretboardNotesPractice,
  teardownFretboardNotesPractice,
  openExecution,
} from './helpers/api'

// Finding every position of a note (ADR-0082). Both positions of the zone are A.
test('all positions of a note are chosen and confirmed', async ({ page }) => {
  const fixture = await createFretboardNotesPractice(
    `E2E locate all ${Date.now()}`,
    {},
    {
      overrides: {
        questionMode: 'locate_all',
        noteFilter: { kind: 'all' },
        zone: {
          include: [
            { strings: [3], frets: [2] },
            { strings: [4], frets: [7] },
          ],
        },
        noteCount: 2,
      },
    },
  )
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.getByTestId('location-question')).toContainText('de A')
    await page.locator('[data-position="4:7"]').click()
    await page.getByTestId('confirm-picks').click()
    // One was left out: it is pointed at until moving on.
    await expect(page.locator('[data-position="3:2"]')).toContainText('!')
    await page.getByRole('button', { name: 'Siguiente' }).click()

    await page.locator('[data-position="4:7"]').click()
    await page.locator('[data-position="3:2"]').click()
    await page.getByTestId('confirm-picks').click()

    await expect(page.locator('.results-card')).toContainText('50')
  } finally {
    await teardownFretboardNotesPractice(fixture)
  }
})
