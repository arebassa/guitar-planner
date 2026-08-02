import { test, expect } from '@playwright/test'

// Coverage for issue #451 (ADR-0064): the tempo Ramp section — one test per
// rampMode, round-tripping through save/reopen, plus the presets list's
// "con rampa" filter and meta chip (structurally present since #449, but
// always empty until this issue made the ramp fields actually settable).

async function fillNumber(page: import('@playwright/test').Page, selector: string, value: string) {
  const input = page.locator(`${selector} input`)
  await input.fill(value)
  await input.blur()
}

test('creates a preset with a Techo (ceiling) ramp and round-trips it on reopen', async ({
  page,
}) => {
  const suffix = Date.now()
  const name = `E2E metronome ramp ceiling ${suffix}`

  await page.goto('/library/metronome-presets/new')
  await page.locator('#field-preset-name').fill(name)
  await page.locator('#field-preset-name').blur()
  await page
    .locator('.field-check-row', { hasText: 'Activar rampa de tempo' })
    .getByRole('button')
    .click()
  await expect(page.getByRole('button', { name: 'Techo' })).toBeVisible()

  await fillNumber(page, '#field-ramp-offset', '15')
  // rampTrigger already defaults to "Compases" — no click needed (and
  // clicking an already-active p-selectbutton option deselects it to null).
  await fillNumber(page, '#field-ramp-interval', '8')
  await fillNumber(page, '#field-ramp-increment', '3')

  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL('/library/metronome-presets')

  const row = page.locator('app-row-card', { hasText: name })
  await expect(row.getByText('Con rampa de tempo')).toBeVisible()
  await row.getByRole('button', { name: 'Editar' }).click()

  await expect(page.locator('#field-ramp-offset input')).toHaveValue('15 bpm')
  await expect(page.locator('#field-ramp-interval input')).toHaveValue('8')
  await expect(page.locator('#field-ramp-increment input')).toHaveValue('3 bpm')

  await page.goto('/library/metronome-presets')
  const cleanupRow = page.locator('app-row-card', { hasText: name })
  await cleanupRow.getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(page.getByText(name)).toHaveCount(0)
})

test('creates a preset with a Suelo (floor) ramp and round-trips it on reopen', async ({
  page,
}) => {
  const suffix = Date.now()
  const name = `E2E metronome ramp floor ${suffix}`

  await page.goto('/library/metronome-presets/new')
  await page.locator('#field-preset-name').fill(name)
  await page.locator('#field-preset-name').blur()
  await page
    .locator('.field-check-row', { hasText: 'Activar rampa de tempo' })
    .getByRole('button')
    .click()
  await page.getByRole('button', { name: 'Suelo' }).click()
  await fillNumber(page, '#field-ramp-offset', '10')

  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL('/library/metronome-presets')

  const row = page.locator('app-row-card', { hasText: name })
  await row.getByRole('button', { name: 'Editar' }).click()
  await expect(page.getByRole('button', { name: 'Suelo' })).toBeVisible()
  await expect(page.locator('#field-ramp-offset input')).toHaveValue('10 bpm')

  await page.goto('/library/metronome-presets')
  const cleanupRow = page.locator('app-row-card', { hasText: name })
  await cleanupRow.getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(page.getByText(name)).toHaveCount(0)
})

test('creates a preset with a Manual ramp, blocks Guardar when startBpm >= maxBpm, and round-trips valid values', async ({
  page,
}) => {
  const suffix = Date.now()
  const name = `E2E metronome ramp manual ${suffix}`

  await page.goto('/library/metronome-presets/new')
  await page.locator('#field-preset-name').fill(name)
  await page.locator('#field-preset-name').blur()
  await page
    .locator('.field-check-row', { hasText: 'Activar rampa de tempo' })
    .getByRole('button')
    .click()
  await page.getByRole('button', { name: 'Manual' }).click()
  await expect(page.getByText('BPM inicial')).toBeVisible()

  // Invalid: start >= max.
  await fillNumber(page, '#field-ramp-start', '120')
  await fillNumber(page, '#field-ramp-max', '100')
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeDisabled()

  // Fix it.
  await fillNumber(page, '#field-ramp-max', '150')
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()

  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL('/library/metronome-presets')

  const row = page.locator('app-row-card', { hasText: name })
  await row.getByRole('button', { name: 'Editar' }).click()
  await expect(page.locator('#field-ramp-start input')).toHaveValue('120 bpm')
  await expect(page.locator('#field-ramp-max input')).toHaveValue('150 bpm')

  await page.goto('/library/metronome-presets')
  const cleanupRow = page.locator('app-row-card', { hasText: name })
  await cleanupRow.getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(page.getByText(name)).toHaveCount(0)
})

test('the "con rampa" filter on the presets list matches only presets with rampEnabled', async ({
  page,
}) => {
  const suffix = Date.now()
  const withRamp = `E2E metronome filter ramp ${suffix}`
  const withoutRamp = `E2E metronome filter no ramp ${suffix}`

  await page.goto('/library/metronome-presets/new')
  await page.locator('#field-preset-name').fill(withRamp)
  await page.locator('#field-preset-name').blur()
  await page
    .locator('.field-check-row', { hasText: 'Activar rampa de tempo' })
    .getByRole('button')
    .click()
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL('/library/metronome-presets')

  await page.goto('/library/metronome-presets/new')
  await page.locator('#field-preset-name').fill(withoutRamp)
  await page.locator('#field-preset-name').blur()
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page).toHaveURL('/library/metronome-presets')

  await expect(page.getByText(withRamp)).toBeVisible()
  await expect(page.getByText(withoutRamp)).toBeVisible()
  await expect(
    page.locator('app-row-card', { hasText: withRamp }).getByText('Con rampa de tempo'),
  ).toBeVisible()
  await expect(
    page.locator('app-row-card', { hasText: withoutRamp }).getByText('Con rampa de tempo'),
  ).toHaveCount(0)

  const filterToggle = page.locator('.filter-check-row', { hasText: 'Con rampa de tempo' })
  await filterToggle.click()
  await expect(page.getByText(withRamp)).toBeVisible()
  await expect(page.getByText(withoutRamp)).toHaveCount(0)

  await filterToggle.click()
  await expect(page.getByText(withoutRamp)).toBeVisible()

  const withRampRow = page.locator('app-row-card', { hasText: withRamp })
  await withRampRow.getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  const withoutRampRow = page.locator('app-row-card', { hasText: withoutRamp })
  await withoutRampRow.getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
})
