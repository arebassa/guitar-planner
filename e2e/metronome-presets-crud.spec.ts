import { test, expect } from '@playwright/test'

// Coverage for issue #449 (ADR-0064): MetronomePreset CRUD via the Basic
// editor — create/list/edit/delete through /library/metronome-presets
// (moved from /metronome/presets by issue #530/ADR-0072).
test('creates, lists, edits, and deletes a Metronome Preset via the Basic editor', async ({
  page,
}) => {
  const suffix = Date.now()
  const name = `E2E metronome preset ${suffix}`
  const renamed = `E2E metronome preset renamed ${suffix}`

  await page.goto('/library/metronome-presets')
  await page.getByRole('button', { name: 'Nuevo preset' }).click()
  await expect(page).toHaveURL('/library/metronome-presets/new')

  await page.locator('#field-preset-name').fill(name)
  await page.locator('#field-preset-name').blur()
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL('/library/metronome-presets')
  await expect(page.getByText(name)).toBeVisible()

  const row = page.locator('app-row-card', { hasText: name })
  await row.getByRole('button', { name: 'Editar' }).click()
  await expect(page).toHaveURL(/\/library\/metronome-presets\/.+\/edit/)

  await page.locator('#field-preset-name').fill(renamed)
  await page.locator('#field-preset-name').blur()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL('/library/metronome-presets')
  await expect(page.getByText(renamed)).toBeVisible()
  await expect(page.getByText(name, { exact: true })).toHaveCount(0)

  const renamedRow = page.locator('app-row-card', { hasText: renamed })
  await renamedRow.getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(page.getByText(renamed)).toHaveCount(0)
})

test('the "Solo el primero" Basic control produces a preset visible in the list with the correct meta chips', async ({
  page,
}) => {
  const suffix = Date.now()
  const name = `E2E metronome sparse click ${suffix}`

  await page.goto('/library/metronome-presets/new')
  await page.locator('#field-preset-name').fill(name)
  await page.getByRole('button', { name: 'Solo el primero' }).click()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL('/library/metronome-presets')

  const row = page.locator('app-row-card', { hasText: name })
  await expect(row.getByText('4/4')).toBeVisible()
  await expect(row.getByText('Básico')).toBeVisible()

  await row.getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(page.getByText(name)).toHaveCount(0)
})
