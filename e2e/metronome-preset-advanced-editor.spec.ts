import { test, expect } from '@playwright/test'

// Coverage for issue #450 (ADR-0064): the Advanced per-pulse rhythm editor
// and the basic<->advanced mode-switch behavior.
//
// A brand-new preset's default Basic selection (everyPulse, subdivisionCount 1,
// sound 'click', accentFirst) materializes into Advanced as: pulse 0 = [click
// acentuado ("•!")], every other pulse = [click ("•")] — never silent. Tests
// below build on that known starting state rather than assuming silence.
test('creates a preset in Advanced mode with mixed subdivisions and round-trips it on reopen', async ({
  page,
}) => {
  const suffix = Date.now()
  const name = `E2E metronome advanced ${suffix}`

  await page.goto('/library/metronome-presets/new')
  await page.locator('#field-preset-name').fill(name)
  await page.getByRole('button', { name: 'Avanzado' }).click()

  const pulseGroups = page.locator('.pulse-group')
  await expect(pulseGroups).toHaveCount(4) // default 4/4
  await expect(pulseGroups.nth(0).locator('.grid-cell').nth(0)).toContainText('•!')

  // Pulse 1: triplet subdivision (new cells 2-3 default silent), click cell 2 once (silent -> click).
  await pulseGroups.nth(0).getByRole('button', { name: 'Tresillo', exact: true }).click()
  await expect(pulseGroups.nth(0).locator('.grid-cell')).toHaveCount(3)
  await pulseGroups.nth(0).locator('.grid-cell').nth(1).click()

  // Pulse 2: sixteenth-note subdivision, click the new cell 2 twice (silent -> click -> click acentuado).
  await pulseGroups.nth(1).getByRole('button', { name: 'Semicorchea', exact: true }).click()
  await expect(pulseGroups.nth(1).locator('.grid-cell')).toHaveCount(4)
  await pulseGroups.nth(1).locator('.grid-cell').nth(1).click()
  await pulseGroups.nth(1).locator('.grid-cell').nth(1).click()

  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL('/library/metronome-presets')

  const row = page.locator('app-row-card', { hasText: name })
  await row.getByRole('button', { name: 'Editar' }).click()
  await expect(page).toHaveURL(/\/library\/metronome-presets\/.+\/edit/)

  // Advanced mode should already be selected on reopen (mode: 'advanced' was persisted).
  const reopenedGroups = page.locator('.pulse-group')
  await expect(reopenedGroups).toHaveCount(4)
  await expect(reopenedGroups.nth(0).locator('.grid-cell')).toHaveCount(3)
  await expect(reopenedGroups.nth(1).locator('.grid-cell')).toHaveCount(4)
  await expect(reopenedGroups.nth(0).locator('.grid-cell').nth(0)).toContainText('•!')
  await expect(reopenedGroups.nth(0).locator('.grid-cell').nth(1)).toContainText('•')
  await expect(reopenedGroups.nth(0).locator('.grid-cell').nth(2)).toContainText('—')
  await expect(reopenedGroups.nth(1).locator('.grid-cell').nth(0)).toContainText('•')
  await expect(reopenedGroups.nth(1).locator('.grid-cell').nth(1)).toContainText('•!')
  await expect(reopenedGroups.nth(1).locator('.grid-cell').nth(2)).toContainText('—')

  await page.goto('/library/metronome-presets')
  const cleanupRow = page.locator('app-row-card', { hasText: name })
  await cleanupRow.getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(page.getByText(name)).toHaveCount(0)
})

test('switching from Advanced to Básico shows a confirm dialog when the grid is not representable, and cancel keeps Advanced', async ({
  page,
}) => {
  const suffix = Date.now()
  const name = `E2E metronome mode switch ${suffix}`

  await page.goto('/library/metronome-presets/new')
  await page.locator('#field-preset-name').fill(name)
  await page.getByRole('button', { name: 'Avanzado' }).click()

  // Make pulse 2 use a different subdivision than pulse 1 — not representable in Básico.
  const pulseGroups = page.locator('.pulse-group')
  await pulseGroups.nth(1).getByRole('button', { name: 'Corchea', exact: true }).click()

  await page.getByRole('button', { name: 'Básico', exact: true }).click()
  await expect(page.getByText('Al cambiar a modo básico')).toBeVisible()

  // Cancel: stays in Advanced, grid untouched.
  await page.getByRole('alertdialog').getByRole('button', { name: 'No', exact: true }).click()
  await expect(page.locator('.pulse-group')).toHaveCount(4)

  // Try again and confirm this time.
  await page.getByRole('button', { name: 'Básico', exact: true }).click()
  await expect(page.getByText('Al cambiar a modo básico')).toBeVisible()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(page.locator('.pulse-group')).toHaveCount(0)
  await expect(page.getByText('Qué pulsos suenan')).toBeVisible()
})
