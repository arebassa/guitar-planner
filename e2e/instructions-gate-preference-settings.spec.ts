import { test, expect } from '@playwright/test'
import { getSettings, updateInstructionsGatePreference } from './helpers/api'

// Coverage for issue #499 (ADR-0068): /settings gains an "Instrucciones
// antes de empezar" card — a 3-option p-selectbutton. It shares the page's
// single Guardar button with the existing Atajos de teclado section (no
// per-card save button — two Guardar buttons on one page made no sense).
test.describe('Instructions Gate preference on /settings (issue #499, ADR-0068)', () => {
  test('changes the preference, saves via the page-level Guardar, and persists across a reload', async ({
    page,
  }) => {
    const original = await getSettings()
    // Deterministic starting point, independent of whatever a previous run
    // left behind — the assertions below assume "respect_exercise" going in.
    await updateInstructionsGatePreference('respect_exercise')

    try {
      await page.goto('/settings')
      await expect(page.getByText('Instrucciones antes de empezar')).toBeVisible()

      const guardar = page.getByRole('button', { name: 'Guardar' })
      // Only one Guardar button on the whole page.
      await expect(page.getByRole('button', { name: 'Guardar' })).toHaveCount(1)
      await expect(guardar).toBeDisabled()

      const gateCard = page
        .locator('div.card')
        .filter({ hasText: 'Instrucciones antes de empezar' })
      await gateCard.getByRole('button', { name: 'Siempre', exact: true }).click()
      await expect(guardar).toBeEnabled()

      await guardar.click()
      await expect(page.getByText('Ajustes guardados')).toBeVisible()
      await expect(guardar).toBeDisabled()

      await page.reload()
      const reloadedCard = page
        .locator('div.card')
        .filter({ hasText: 'Instrucciones antes de empezar' })
      await expect(
        reloadedCard.getByRole('button', { name: 'Siempre', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true')
    } finally {
      await updateInstructionsGatePreference(original.instructionsGatePreference)
    }
  })

  test('changing only the Instructions Gate preference still enables the shared Guardar button', async ({
    page,
  }) => {
    const original = await getSettings()
    await updateInstructionsGatePreference('respect_exercise')

    try {
      await page.goto('/settings')

      const guardar = page.getByRole('button', { name: 'Guardar' })
      await expect(guardar).toBeDisabled()

      const gateCard = page
        .locator('div.card')
        .filter({ hasText: 'Instrucciones antes de empezar' })
      await gateCard.getByRole('button', { name: 'Nunca', exact: true }).click()

      // Dirty from the Instructions Gate section alone is enough to enable
      // the one shared save action for the whole page.
      await expect(guardar).toBeEnabled()

      await guardar.click()
      await expect(page.getByText('Ajustes guardados')).toBeVisible()
      await expect(guardar).toBeDisabled()
    } finally {
      await updateInstructionsGatePreference(original.instructionsGatePreference)
    }
  })

  // Regression: p-selectbutton defaults allowEmpty to true, so clicking the
  // already-active option deselects it to null — which then reached the
  // backend as a non-nullable-column violation (confirmed live via a real
  // browser before this test existed). [allowEmpty]="false" makes clicking
  // the active option a no-op instead.
  test('clicking the already-active option is a no-op, not a deselect', async ({ page }) => {
    const original = await getSettings()
    await updateInstructionsGatePreference('always')

    try {
      await page.goto('/settings')

      const gateCard = page
        .locator('div.card')
        .filter({ hasText: 'Instrucciones antes de empezar' })
      const siempreButton = gateCard.getByRole('button', { name: 'Siempre', exact: true })
      await expect(siempreButton).toHaveAttribute('aria-pressed', 'true')

      await siempreButton.click()

      // Still selected — not deselected to nothing.
      await expect(siempreButton).toHaveAttribute('aria-pressed', 'true')
      // No real change was made, so the shared Guardar stays disabled.
      await expect(page.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    } finally {
      await updateInstructionsGatePreference(original.instructionsGatePreference)
    }
  })
})
