import { test, expect } from '@playwright/test'
import {
  createMetronomePreset,
  deleteMetronomePreset,
  getSettings,
  updateMetronomeSettings,
} from './helpers/api'

// Coverage for issue #453 (ADR-0064): /metronome/settings lets the user pick
// the default MetronomePreset (used when an Exercise/Variation has no
// resolvedMetronomePresetId of its own) and the metronome's default
// volume/mute — persisted on the shared UserSettings row.
test('changes the default preset and volume, saves, and both persist across a reload', async ({
  page,
}) => {
  const suffix = Date.now()
  const presetName = `E2E metronome settings preset ${suffix}`
  const preset = await createMetronomePreset(presetName)
  const original = await getSettings()

  try {
    await page.goto('/metronome/settings')
    await expect(page.getByText('Ajustes del metrónomo')).toBeVisible()

    await page.locator('#field-default-preset').click()
    await page.getByRole('option', { name: presetName }).click()

    const handle = page.locator('.p-slider-handle')
    const box = (await handle.boundingBox())!
    const volumeLabelBefore = await page
      .locator('.field label', { hasText: 'Volumen:' })
      .innerText()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 - 80, box.y + box.height / 2, { steps: 10 })
    await page.mouse.up()

    const volumeLabelAfter = await page.locator('.field label', { hasText: 'Volumen:' }).innerText()
    expect(volumeLabelAfter).not.toBe(volumeLabelBefore)

    await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText('Ajustes del metrónomo guardados')).toBeVisible()

    await page.reload()
    await expect(page.locator('#field-default-preset')).toContainText(presetName)
    await expect(page.locator('.field label', { hasText: 'Volumen:' })).toHaveText(volumeLabelAfter)
  } finally {
    await updateMetronomeSettings({
      defaultMetronomePresetId: original.defaultMetronomePresetId,
      metronomeVolume: original.metronomeVolume,
      metronomeMuted: original.metronomeMuted,
    })
    await deleteMetronomePreset(preset.id)
  }
})

test('the mute toggle row (click on label or switch) persists across a reload', async ({
  page,
}) => {
  const original = await getSettings()

  try {
    await page.goto('/metronome/settings')
    await expect(page.getByText('Ajustes del metrónomo')).toBeVisible()

    const muteRow = page.locator('.field-check-row', { hasText: 'Silenciar por defecto' })
    await expect(muteRow.locator('p-toggleswitch')).toHaveAttribute('data-p-checked', 'false')
    await muteRow.click()
    await expect(muteRow.locator('p-toggleswitch')).toHaveAttribute('data-p-checked', 'true')

    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByText('Ajustes del metrónomo guardados')).toBeVisible()

    await page.reload()
    await expect(
      page
        .locator('.field-check-row', { hasText: 'Silenciar por defecto' })
        .locator('p-toggleswitch'),
    ).toHaveAttribute('data-p-checked', 'true')
  } finally {
    await updateMetronomeSettings({
      defaultMetronomePresetId: original.defaultMetronomePresetId,
      metronomeVolume: original.metronomeVolume,
      metronomeMuted: original.metronomeMuted,
    })
  }
})
