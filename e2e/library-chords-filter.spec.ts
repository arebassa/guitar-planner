import { test, expect } from '@playwright/test'
import { createChord, deleteChord } from './helpers/api'

// Regression coverage for issue #422: the Difficulty filter on
// /library/chords was consolidated onto the shared app-difficulty-filter
// component (previously its own checkbox+text-stars implementation).
test('the Difficulty filter narrows the chord list to the selected star value', async ({
  page,
}) => {
  const suffix = Date.now()
  const easyName = `E2E filter easy chord ${suffix}`
  const hardName = `E2E filter hard chord ${suffix}`

  const easy = await createChord(easyName, 2)
  const hard = await createChord(hardName, 4)

  try {
    await page.goto('/library/chords')

    await expect(page.getByText(easyName)).toBeVisible()
    await expect(page.getByText(hardName)).toBeVisible()

    await page.getByRole('button', { name: '4 estrellas', exact: true }).click()

    await expect(page.getByText(hardName)).toBeVisible()
    await expect(page.getByText(easyName)).toHaveCount(0)

    // Deselecting the chip restores the full list.
    await page.getByRole('button', { name: '4 estrellas', exact: true }).click()
    await expect(page.getByText(easyName)).toBeVisible()
    await expect(page.getByText(hardName)).toBeVisible()
  } finally {
    await deleteChord(easy.id)
    await deleteChord(hard.id)
  }
})
