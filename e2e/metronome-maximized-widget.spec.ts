import { test, expect } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createChord,
  createCagedFingering,
  deleteChord,
  createExercise,
  deleteExercise,
  createMetronomePreset,
  deleteMetronomePreset,
  createPinnedTemplate,
  deleteTemplate,
  generatePractice,
  deletePractice,
  getSettings,
  updateMetronomeSettings,
  openExecution,
} from './helpers/api'

// Coverage for issue #455 (ADR-0063/ADR-0064): the compact variant of
// app-metronome-widget in Maximized Execution Mode's floating widgets
// stack. Uses `caged` since it's a maximizable type (hasMaximizableContent)
// that also has an interactive `repetitions` criterion, so the compact
// widget renders alongside the compact criterion ring exactly as it will in
// real use.
test('shows the compact metronome widget in the floating stack when maximized, and normal mode resumes the same mute state on exit', async ({
  page,
}) => {
  const suffix = Date.now()
  const categoryName = `E2E metronome maximized category ${suffix}`
  const chordName = `E2E metronome maximized chord ${suffix}`
  const exerciseName = `E2E metronome maximized exercise ${suffix}`
  const presetName = `E2E metronome maximized preset ${suffix}`

  const originalSettings = await getSettings()
  const category = await createCategory(categoryName)
  const chord = await createChord(chordName)
  await createCagedFingering(chord.id, 'C')
  const preset = await createMetronomePreset(presetName)
  const exercise = await createExercise({
    name: exerciseName,
    type: 'caged',
    categoryIds: [category.id],
    bpm: 90,
    metronomePresetId: preset.id,
    successCriteria: { version: 1, type: 'repetitions', count: 10 },
    payload: {
      version: 1,
      chordId: chord.id,
      selectedShapes: ['C'],
      sequenceType: 'fixed',
      advanceMode: 'manual',
      beatsPerShape: 4,
    },
  })
  const template = await createPinnedTemplate(
    `E2E metronome maximized template ${suffix}`,
    exercise.id,
  )
  const practice = await generatePractice(template.id)

  try {
    await openExecution(page, practice.id)
    await page.getByRole('button', { name: 'Empezar' }).click()

    const normalWidget = page.locator('.metronome-widget:not(.metronome-widget--compact)')
    await expect(normalWidget).toBeVisible()
    await expect(normalWidget.locator('.metronome-widget__ring')).not.toHaveClass(
      /metronome-widget__ring--idle/,
    )

    // Mute before maximizing — must still be muted in the compact widget,
    // and still muted again once we come back to normal mode.
    await normalWidget.getByRole('button', { name: 'Volumen del metrónomo' }).click()
    const normalMuteRow = page.locator('.metronome-widget__mute-row')
    await normalMuteRow.click()
    await expect(normalMuteRow.locator('p-toggleswitch')).toHaveAttribute('data-p-checked', 'true')

    // Click elsewhere (not Escape — that also exits Maximized Mode once
    // maximized, see below) to dismiss the popover before proceeding.
    await page.locator('.exercise-shell__title').click()
    await page.getByRole('button', { name: 'Maximizar' }).click()

    await expect(normalWidget).toHaveCount(0)
    const compactWidget = page.locator('.exercise-shell__mini-widgets .metronome-widget--compact')
    await expect(compactWidget).toBeVisible()
    // No preset name in compact mode.
    await expect(compactWidget.locator('.metronome-widget__name')).toHaveCount(0)
    // Still running (not idle) — the compact instance replaces the normal
    // one and must pick the click back up rather than silently stopping.
    await expect(compactWidget.locator('.metronome-widget__ring')).not.toHaveClass(
      /metronome-widget__ring--idle/,
    )
    // ADR-0069: the compact ring shows the pulse position too, not just the
    // normal variant — this fixture's single-pulse preset means beatsPerBar
    // is 1. No BPM shown at all in compact mode — no room for the line, and
    // the header's own static BPM label already disappears in Maximized
    // Mode (ADR-0066).
    await expect(compactWidget.locator('.metronome-widget__pulse')).toHaveText('1/1')
    await expect(compactWidget.locator('.metronome-widget__bpm-label')).toHaveCount(0)
    // The compact stack also shows the interactive repetitions ring.
    await expect(page.locator('.exercise-shell__mini-widgets .criterion-ring__value')).toBeVisible()

    // Mute state carried over (shared UserSettings, not widget-local).
    await compactWidget.getByRole('button', { name: 'Volumen del metrónomo' }).click()
    const compactMuteRow = page.locator('.metronome-widget__mute-row')
    await expect(compactMuteRow.locator('p-toggleswitch')).toHaveAttribute('data-p-checked', 'true')

    // Click elsewhere to dismiss the popover — Escape would also exit
    // Maximized Mode itself while it's active.
    await page.locator('.exercise-shell__content').click()
    await page.getByRole('button', { name: 'Restaurar' }).click()

    await expect(compactWidget).toHaveCount(0)
    await expect(normalWidget).toBeVisible()
    await expect(normalWidget.locator('.metronome-widget__ring')).not.toHaveClass(
      /metronome-widget__ring--idle/,
    )
    await normalWidget.getByRole('button', { name: 'Volumen del metrónomo' }).click()
    await expect(page.locator('.metronome-widget__mute-row p-toggleswitch')).toHaveAttribute(
      'data-p-checked',
      'true',
    )
  } finally {
    await updateMetronomeSettings({
      defaultMetronomePresetId: originalSettings.defaultMetronomePresetId,
      metronomeVolume: originalSettings.metronomeVolume,
      metronomeMuted: originalSettings.metronomeMuted,
    })
    await deletePractice(practice.id)
    await deleteTemplate(template.id)
    await deleteExercise(exercise.id)
    await archiveCategory(category.id)
    await deleteChord(chord.id)
    await deleteMetronomePreset(preset.id)
  }
})
