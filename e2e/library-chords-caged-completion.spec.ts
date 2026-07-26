import { test, expect } from '@playwright/test'
import { createChord, deleteChord, createCagedFingering } from './helpers/api'

// Coverage for issue #445 / ADR-0062: fingerings/CAGED-completion counts and
// the "CAGED incompleto" filter on /library/chords.
test.describe('CAGED completion summary on the chord library', () => {
  test('meta chips show the fingerings count and X/5 CAGED coverage', async ({ page }) => {
    const suffix = Date.now()
    const incompleteName = `E2E caged incomplete ${suffix}`
    const completeName = `E2E caged complete ${suffix}`

    const incomplete = await createChord(incompleteName)
    await createCagedFingering(incomplete.id, 'C')
    await createCagedFingering(incomplete.id, 'A')

    const complete = await createChord(completeName)
    for (const shape of ['C', 'A', 'G', 'E', 'D'] as const) {
      await createCagedFingering(complete.id, shape)
    }

    try {
      await page.goto('/library/chords')

      const incompleteRow = page.locator('.row-card', { hasText: incompleteName })
      await expect(incompleteRow.getByText('2 digitaciones')).toBeVisible()
      await expect(incompleteRow.getByText('2/5 CAGED')).toBeVisible()

      const completeRow = page.locator('.row-card', { hasText: completeName })
      await expect(completeRow.getByText('5 digitaciones')).toBeVisible()
      await expect(completeRow.getByText('5/5 CAGED')).toBeVisible()
    } finally {
      await deleteChord(incomplete.id)
      await deleteChord(complete.id)
    }
  })

  test('the "CAGED incompleto" toggle hides fully-covered chords, via a real mouse click on the switch and on its label text', async ({
    page,
  }) => {
    const suffix = Date.now()
    const incompleteName = `E2E caged filter incomplete ${suffix}`
    const completeName = `E2E caged filter complete ${suffix}`

    const incomplete = await createChord(incompleteName)
    await createCagedFingering(incomplete.id, 'C')

    const complete = await createChord(completeName)
    for (const shape of ['C', 'A', 'G', 'E', 'D'] as const) {
      await createCagedFingering(complete.id, shape)
    }

    try {
      await page.goto('/library/chords')

      await expect(page.getByText(incompleteName)).toBeVisible()
      await expect(page.getByText(completeName)).toBeVisible()

      // Regression guard for issue #444: a plain mouse click directly on the
      // switch must toggle it (the old `<label>`-wrapped pattern silently
      // no-ops on click).
      await page.locator('.filter-check-row p-toggleswitch').click()

      await expect(page.getByText(incompleteName)).toBeVisible()
      await expect(page.getByText(completeName)).toHaveCount(0)

      // Clicking the row's label text (not the switch itself) must also
      // toggle it back — the guarded wrapper click handler.
      await page.getByText('CAGED incompleto').click()

      await expect(page.getByText(incompleteName)).toBeVisible()
      await expect(page.getByText(completeName)).toBeVisible()
    } finally {
      await deleteChord(incomplete.id)
      await deleteChord(complete.id)
    }
  })
})
