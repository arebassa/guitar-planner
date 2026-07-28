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
  archiveTemplate,
  generatePractice,
  deletePractice,
  getSettings,
  updateMetronomeSettings,
} from './helpers/api'

// Coverage for issue #454 (ADR-0063/ADR-0064): the audible-metronome
// execution widget — normal (non-maximized) mode only, shared row with the
// Success Criterion section. Uses `caged` (advanceMode: 'manual') since it's
// the simplest existing type whose execution component implements
// pause()/resume(), needed to exercise the widget's paused visual state.
test('renders the metronome widget, mute/volume popover, paused state, and stops on Terminar', async ({
  page,
}) => {
  const suffix = Date.now()
  const categoryName = `E2E metronome widget category ${suffix}`
  const chordName = `E2E metronome widget chord ${suffix}`
  const exerciseName = `E2E metronome widget exercise ${suffix}`
  const presetName = `E2E metronome widget preset ${suffix}`

  const originalSettings = await getSettings()
  const category = await createCategory(categoryName)
  const chord = await createChord(chordName)
  await createCagedFingering(chord.id, 'C')
  const preset = await createMetronomePreset(presetName)
  const exercise = await createExercise({
    name: exerciseName,
    type: 'caged',
    categoryIds: [category.id],
    bpm: 80,
    metronomePresetId: preset.id,
    successCriteria: { version: 1, type: 'free', content: null },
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
    `E2E metronome widget template ${suffix}`,
    exercise.id,
  )
  const practice = await generatePractice(template.id)

  try {
    await page.goto(`/practices/${practice.id}/execute`)
    await page.getByRole('button', { name: 'Empezar' }).click()

    // Renders next to the Success Criterion, showing the resolved preset's name.
    const widget = page.locator('.metronome-widget')
    await expect(widget).toBeVisible()
    await expect(widget.locator('.metronome-widget__name')).toHaveText(presetName)
    await expect(page.locator('.exercise-shell__criterion-row')).toBeVisible()
    // Running (not idle) once started, not paused yet.
    await expect(widget.locator('.metronome-widget__ring')).not.toHaveClass(
      /metronome-widget__ring--idle/,
    )
    await expect(widget.locator('.metronome-widget__ring')).not.toHaveClass(
      /metronome-widget__ring--paused/,
    )
    // ADR-0066: the ring shows the currently-effective bpm — no Ramp on
    // this preset, so it matches the exercise's configured bpm.
    await expect(widget.locator('.metronome-widget__bpm')).toHaveText('80')

    // Volume popover: guarded mute row + slider.
    await widget.getByRole('button', { name: 'Volumen del metrónomo' }).click()
    const muteRow = page.locator('.metronome-widget__mute-row')
    await expect(muteRow).toBeVisible()
    await expect(muteRow.getByText('Silenciar')).toBeVisible()

    const toggle = muteRow.locator('p-toggleswitch')
    await expect(toggle).toHaveAttribute('data-p-checked', 'false')
    await muteRow.click() // guarded click on the row, not the switch itself
    await expect(toggle).toHaveAttribute('data-p-checked', 'true')
    await muteRow.click()
    await expect(toggle).toHaveAttribute('data-p-checked', 'false')

    const handle = page.locator('.metronome-widget__volume-panel .p-slider-handle')
    const box = (await handle.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2, { steps: 10 })
    await page.mouse.up()

    // Close the popover before interacting with the shell's own footer.
    await page.keyboard.press('Escape')

    // Pause/resume the exercise — the widget's ring dims while paused.
    await page.locator('.exercise-shell__actions button:has(span.pi-pause)').click()
    await expect(widget.locator('.metronome-widget__ring')).toHaveClass(
      /metronome-widget__ring--paused/,
    )
    await page.locator('.exercise-shell__actions button:has(span.pi-play)').click()
    await expect(widget.locator('.metronome-widget__ring')).not.toHaveClass(
      /metronome-widget__ring--paused/,
    )

    // Terminar stops the click immediately (independent of the rating
    // phase's own "started" gate — see metronomeRunning in
    // practice-execution-page.component.ts).
    await page.getByRole('button', { name: 'Terminar' }).click()
    await expect(widget.locator('.metronome-widget__ring')).toHaveClass(
      /metronome-widget__ring--idle/,
    )
    await expect(widget.locator('.metronome-widget__bpm')).toHaveText('80')
  } finally {
    // The widget's own mute/volume popover persists to the same shared
    // UserSettings row that /metronome/settings reads and writes (issue
    // #453) — restore it so this test doesn't leave other tests reading a
    // polluted volume.
    await updateMetronomeSettings({
      defaultMetronomePresetId: originalSettings.defaultMetronomePresetId,
      metronomeVolume: originalSettings.metronomeVolume,
      metronomeMuted: originalSettings.metronomeMuted,
    })
    await deletePractice(practice.id)
    await archiveTemplate(template.id)
    await deleteExercise(exercise.id)
    await archiveCategory(category.id)
    await deleteChord(chord.id)
    await deleteMetronomePreset(preset.id)
  }
})

// Coverage for issue #486 (ADR-0066): the ring's bpm readout is the engine's
// currently-effective bpm, not the exercise's static configured bpm — the
// two only diverge once a Ramp is active. `rampMode: 'floor'` starts the
// Ramp exactly at the exercise's own bpm (easy to assert as the initial
// value) and climbs `rampOffsetBpm` above it after `rampInterval` seconds of
// real playing time.
test('the ring shows the ramp-elevated bpm, not the static exercise bpm, once a Ramp climbs', async ({
  page,
}) => {
  const suffix = Date.now()
  const categoryName = `E2E metronome ramp category ${suffix}`
  const chordName = `E2E metronome ramp chord ${suffix}`
  const exerciseName = `E2E metronome ramp exercise ${suffix}`
  const presetName = `E2E metronome ramp preset ${suffix}`

  const originalSettings = await getSettings()
  const category = await createCategory(categoryName)
  const chord = await createChord(chordName)
  await createCagedFingering(chord.id, 'C')
  const preset = await createMetronomePreset(presetName, {
    rampEnabled: true,
    rampMode: 'floor',
    rampOffsetBpm: 40,
    rampTrigger: 'time',
    rampInterval: 3,
    rampIncrementBpm: 40,
  })
  const exercise = await createExercise({
    name: exerciseName,
    type: 'caged',
    categoryIds: [category.id],
    bpm: 60,
    metronomePresetId: preset.id,
    successCriteria: { version: 1, type: 'free', content: null },
    payload: {
      version: 1,
      chordId: chord.id,
      selectedShapes: ['C'],
      sequenceType: 'fixed',
      advanceMode: 'manual',
      beatsPerShape: 4,
    },
  })
  const template = await createPinnedTemplate(`E2E metronome ramp template ${suffix}`, exercise.id)
  const practice = await generatePractice(template.id)

  try {
    await page.goto(`/practices/${practice.id}/execute`)
    await page.getByRole('button', { name: 'Empezar' }).click()

    const widget = page.locator('.metronome-widget')
    // Ramp starts exactly at the exercise's bpm in floor mode.
    await expect(widget.locator('.metronome-widget__bpm')).toHaveText('60')

    // After rampInterval (3s) of real playing time, the ramp climbs to
    // (and holds at) baseBpm + rampOffsetBpm — Playwright polls this
    // assertion until it passes rather than a fixed sleep.
    await expect(widget.locator('.metronome-widget__bpm')).toHaveText('100', { timeout: 8000 })
  } finally {
    await updateMetronomeSettings({
      defaultMetronomePresetId: originalSettings.defaultMetronomePresetId,
      metronomeVolume: originalSettings.metronomeVolume,
      metronomeMuted: originalSettings.metronomeMuted,
    })
    await deletePractice(practice.id)
    await archiveTemplate(template.id)
    await deleteExercise(exercise.id)
    await archiveCategory(category.id)
    await deleteChord(chord.id)
    await deleteMetronomePreset(preset.id)
  }
})

test('the widget is absent (not disabled) for an exercise with no resolved bpm', async ({
  page,
}) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E metronome widget no-bpm category ${suffix}`)
  const exercise = await createExercise({
    name: `E2E metronome widget no-bpm exercise ${suffix}`,
    type: 'free',
    categoryIds: [category.id],
    successCriteria: { version: 1, type: 'free', content: null },
    // no bpm, no metronomePresetId
  })
  const template = await createPinnedTemplate(
    `E2E metronome widget no-bpm template ${suffix}`,
    exercise.id,
  )
  const practice = await generatePractice(template.id)

  try {
    await page.goto(`/practices/${practice.id}/execute`)
    await page.getByRole('button', { name: 'Empezar' }).click()

    await expect(page.locator('.exercise-shell__criterion-row')).toBeVisible()
    await expect(page.locator('.metronome-widget')).toHaveCount(0)
  } finally {
    await deletePractice(practice.id)
    await archiveTemplate(template.id)
    await deleteExercise(exercise.id)
    await archiveCategory(category.id)
  }
})
