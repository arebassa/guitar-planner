import { test, expect } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createExercise,
  archiveExercise,
  createMetronomePreset,
  getSettings,
  updateMetronomeSettings,
} from './helpers/api'

// Coverage for issue #542: the header's own Pausar/Reanudar (always visible
// for an in_progress/paused Practice, persists Practice.state to the
// backend) used to only stop the elapsed-time timer — the metronome kept
// clicking, because `pause()`/`resume()` never touched `executionPaused`
// (the signal `metronomeRunning` and the widget's own `[paused]` input
// depend on). Uses `strumming`, which has no pause()/resume() of its own
// (see StrummingExecutionComponent) — so the shell's *own* pause button
// (covered by metronome-execution-widget.spec.ts, using `caged`) never
// renders here, and the header button above is the only way to pause,
// matching how this bug was originally reported (and reproduced) via a
// Quick Practice. CONTEXT.md's Metrónomo entry documents the click as
// pausing/resuming "exactly in sync with Pausar/Reanudar".
test('the header Pausar/Reanudar (not just the shell one) also pauses/resumes the metronome click', async ({
  page,
}) => {
  const suffix = Date.now()
  const categoryName = `E2E metronome pause sync category ${suffix}`
  const exerciseName = `E2E metronome pause sync exercise ${suffix}`
  const presetName = `E2E metronome pause sync preset ${suffix}`

  const originalSettings = await getSettings()
  const category = await createCategory(categoryName)
  const preset = await createMetronomePreset(presetName)
  const exercise = await createExercise({
    name: exerciseName,
    type: 'strumming',
    categoryIds: [category.id],
    bpm: 80,
    metronomePresetId: preset.id,
    successCriteria: { version: 1, type: 'free', content: null },
    payload: {
      version: 1,
      timeSignature: '4/4',
      subdivision: 'eighth',
      bars: 1,
      generationMode: 'fixed',
      pattern: [{ beat: 1, stroke: 'down' }],
    },
  })

  try {
    await page.goto('/practices/quick')
    const row = page.locator('app-row-card', { hasText: exerciseName })
    await expect(row).toBeVisible()
    await row.getByRole('button', { name: 'Practicar ahora' }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: '5 min', exact: true }).click()
    await dialog.getByRole('button', { name: 'Empezar' }).click()

    await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)

    // strumming has no pause()/resume() of its own — the shell's own pause
    // button (gated on both existing) never renders; only the header's does.
    await expect(page.locator('.exercise-shell__actions button:has(span.pi-pause)')).toHaveCount(0)

    const widget = page.locator('.metronome-widget')
    await expect(widget).toBeVisible()
    const ring = widget.locator('.metronome-widget__ring')
    await expect(ring).not.toHaveClass(/metronome-widget__ring--idle/)

    await page.getByRole('button', { name: 'Pausar' }).click()
    await expect(ring).toHaveClass(/metronome-widget__ring--idle/)
    await expect(ring).toHaveClass(/metronome-widget__ring--paused/)

    await page.getByRole('button', { name: 'Reanudar' }).click()
    await expect(ring).not.toHaveClass(/metronome-widget__ring--idle/)
    await expect(ring).not.toHaveClass(/metronome-widget__ring--paused/)

    // Drive to completion so teardown's archiveExercise() doesn't reject a
    // still-pending practice.
    await page.getByRole('button', { name: 'Terminar' }).click()
    await page.locator('.star-btn[aria-label="5"]').click()
    await page.getByRole('button', { name: 'Hecho' }).click()
    await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
  } finally {
    await updateMetronomeSettings({
      defaultMetronomePresetId: originalSettings.defaultMetronomePresetId,
      metronomeVolume: originalSettings.metronomeVolume,
      metronomeMuted: originalSettings.metronomeMuted,
    })
    // The exercise ends this test with a completed-Practice history — same
    // as e2e/chord-changes-execution.spec.ts's Quick Practice fixture,
    // archive-only (permanent history), which also means the pinned
    // MetronomePreset (`preset`) stays referenced forever and is left
    // behind rather than deleted.
    await archiveExercise(exercise.id)
    await archiveCategory(category.id)
  }
})
