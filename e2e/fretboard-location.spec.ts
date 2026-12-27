import { test, expect } from '@playwright/test'
import { createFretboardNotesPractice, teardownFretboardNotesPractice } from './helpers/api'

// Finding a given note on a given string (ADR-0082).
test('a note is found on the neck', async ({ page }) => {
  const fixture = await createFretboardNotesPractice(
    `E2E location ${Date.now()}`,
    {},
    {
      overrides: {
        questionMode: 'location',
        noteFilter: { kind: 'all' },
        zone: { include: [{ strings: [4], frets: [7] }] },
        noteCount: 2,
      },
    },
  )
  try {
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.getByTestId('location-question')).toContainText('A en la cuerda 4')
    // Only the asked string can be played, and no name gives the answer away.
    await expect(page.locator('[data-position="3:7"]')).toBeDisabled()
    await expect(page.locator('[data-position="4:7"]')).not.toContainText('A')
    await page.locator('[data-position="4:7"]').click()
    await expect(page.locator('.counter-value.correct')).toHaveText('1')
    await expect(page.locator('[data-position="4:7"]')).toHaveAttribute('aria-pressed', 'false')
    await page.locator('[data-position="4:7"]').click()

    await expect(page.locator('.results-card')).toContainText('100')
  } finally {
    await teardownFretboardNotesPractice(fixture)
  }
})

// MASTIL-04 (issue #609): G is at the open third string and at its 12th fret.
test('the same note is never asked twice in a row', async ({ page }) => {
  const fixture = await createFretboardNotesPractice(
    `E2E location repeat ${Date.now()}`,
    {},
    {
      overrides: {
        questionMode: 'location',
        noteFilter: { kind: 'all' },
        zone: { include: [{ strings: [3], frets: [0, 2, 12] }] },
        noteCount: 12,
      },
    },
  )
  try {
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await page.getByRole('button', { name: 'Empezar' }).click()

    const question = page.getByTestId('location-question')
    let previous = ''
    for (let answered = 1; answered <= 12; answered++) {
      await expect(question).not.toHaveText(previous)
      previous = (await question.innerText()).trim()
      // G is always answered on the open string, away from the 12th fret.
      const fret = previous.includes('G en') ? 0 : 2
      await page.locator(`[data-position="3:${fret}"]`).click()
      if (answered < 12)
        await expect(page.locator('.counter-value.correct')).toHaveText(`${answered}`)
    }
  } finally {
    await teardownFretboardNotesPractice(fixture)
  }
})
