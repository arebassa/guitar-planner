import { test, expect } from '@playwright/test'
import {
  createFretboardNotesPractice,
  teardownFretboardNotesPractice,
  openExecution,
} from './helpers/api'

// ADR-0081: a zone says what is asked; the screen can show much more.
test('a single fret is practised with the whole neck in view', async ({ page }) => {
  const fixture = await createFretboardNotesPractice(
    `E2E zone ${Date.now()}`,
    {},
    { overrides: { zone: { include: [{ strings: [6], frets: [8] }] }, noteCount: 2 } },
  )
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar' }).click()

    const neck = page.locator('app-fretboard-svg')
    // Fret numbers up to the 12th are drawn although only the 8th is asked.
    await expect(neck.getByText('12', { exact: true })).toBeVisible()
    const c = page.getByRole('button', { name: 'C', exact: true })
    await c.click()
    await c.click()

    await expect(page.locator('.results-card')).toBeVisible()
    await expect(page.locator('.results-card')).toContainText('100')
  } finally {
    await teardownFretboardNotesPractice(fixture)
  }
})
