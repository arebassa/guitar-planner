import { test, expect } from '@playwright/test'
import {
  createFretboardNotesPractice,
  teardownFretboardNotesPractice,
  openExecution,
} from './helpers/api'

test.describe('Fretboard Notes string-name labels (issue #381)', () => {
  test('shows which physical strings are in play when the drill uses a subset of strings', async ({
    page,
  }) => {
    const fixture = await createFretboardNotesPractice(`E2E fretboard notes strings ${Date.now()}`)
    try {
      await openExecution(page, fixture.practiceId)

      const svg = page.locator('svg').first()
      await expect(svg).toBeVisible()

      // Drill uses strings [1, 2, 3] => high e, B, G (standard EADGBE tuning)
      await expect(svg.getByText('e', { exact: true })).toBeVisible()
      await expect(svg.getByText('B', { exact: true })).toBeVisible()
      await expect(svg.getByText('G', { exact: true })).toBeVisible()
    } finally {
      await teardownFretboardNotesPractice(fixture)
    }
  })
})
