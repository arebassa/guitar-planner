import { test, expect } from '@playwright/test'
import {
  createMetronomePreset,
  deleteMetronomePreset,
  getSettings,
  updateMetronomeSettings,
} from './helpers/api'

// Coverage for issue #530 (ADR-0072): the standalone /metronome/settings
// page is gone — default preset, volume, and mute now live as a third
// "Metrónomo" card on /settings, sharing that page's single Guardar button
// with Atajos de teclado and Instrucciones antes de empezar (same pattern
// already covered for the Instructions Gate card in
// instructions-gate-preference-settings.spec.ts).
test.describe('Metrónomo section on /settings (issue #530)', () => {
  test('changes the default preset and volume, saves via the shared Guardar, and both persist across a reload', async ({
    page,
  }) => {
    const suffix = Date.now()
    const presetName = `E2E settings metronome preset ${suffix}`
    const preset = await createMetronomePreset(presetName)
    const original = await getSettings()

    try {
      // Room to drag towards zero whatever was saved before.
      await updateMetronomeSettings({
        defaultMetronomePresetId: original.defaultMetronomePresetId,
        metronomeVolume: 50,
        metronomeMuted: original.metronomeMuted,
      })
      await page.goto('/settings')
      await expect(page.getByText('Metrónomo', { exact: true })).toBeVisible()

      const guardar = page.getByRole('button', { name: 'Guardar' })
      // Only one Guardar button on the whole page, even with 3 cards now.
      await expect(page.getByRole('button', { name: 'Guardar' })).toHaveCount(1)

      await page.locator('#field-default-preset').click()
      await page.getByRole('option', { name: presetName }).click()
      await expect(guardar).toBeEnabled()
      // While it closes, the list still covers the slider and takes the drag.
      await expect(page.getByRole('listbox')).toBeHidden()

      const handle = page.locator('.p-slider-handle')
      const box = (await handle.boundingBox())!
      const volumeLabel = page.locator('.field label', { hasText: 'Volumen:' })
      const volumeLabelBefore = await volumeLabel.innerText()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width / 2 - 80, box.y + box.height / 2, { steps: 10 })
      await page.mouse.up()

      await expect(volumeLabel).not.toHaveText(volumeLabelBefore)
      const volumeLabelAfter = await volumeLabel.innerText()

      await guardar.click()
      await expect(page.getByText('Ajustes guardados')).toBeVisible()
      await expect(guardar).toBeDisabled()

      await page.reload()
      await expect(page.locator('#field-default-preset')).toContainText(presetName)
      await expect(page.locator('.field label', { hasText: 'Volumen:' })).toHaveText(
        volumeLabelAfter,
      )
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
    await updateMetronomeSettings({
      defaultMetronomePresetId: original.defaultMetronomePresetId,
      metronomeVolume: original.metronomeVolume,
      metronomeMuted: false,
    })

    try {
      await page.goto('/settings')
      await expect(page.getByText('Metrónomo', { exact: true })).toBeVisible()

      const muteRow = page.locator('.field-check-row', { hasText: 'Silenciar por defecto' })
      await expect(muteRow.locator('p-toggleswitch')).toHaveAttribute('data-p-checked', 'false')
      await muteRow.click()
      await expect(muteRow.locator('p-toggleswitch')).toHaveAttribute('data-p-checked', 'true')

      await page.getByRole('button', { name: 'Guardar' }).click()
      await expect(page.getByText('Ajustes guardados')).toBeVisible()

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

  test('"Gestionar presets" navigates to Biblioteca\'s Presets de metrónomo page', async ({
    page,
  }) => {
    await page.goto('/settings')
    await page.getByRole('button', { name: 'Gestionar presets' }).click()
    await expect(page).toHaveURL(/\/library\/metronome-presets$/)
  })
})
