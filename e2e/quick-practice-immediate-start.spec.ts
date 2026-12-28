import { test, expect } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createExercise,
  deleteExercise,
  getExerciseTypeExample,
  getFirstLibraryId,
  getFirstScaleWithFingering,
  deletePractice,
} from './helpers/api'

// Issues #645, #646, #647: without a Pre-Start Countdown, a Quick Practice starts
// the exercise before it has loaded what it needs.
const CASES = [
  { type: 'sight_reading', running: '.reading-header' },
  { type: 'fretboard_sweep', running: '.current-note-display' },
  { type: 'chord_progression', running: '.current-chord' },
]

for (const { type, running } of CASES) {
  test(`a quick ${type} practice without countdown starts the exercise`, async ({ page }) => {
    const name = `E2E immediate ${type} ${Date.now()}`
    const category = await createCategory(`${name} category`)
    let exerciseId: string | undefined
    try {
      let json = JSON.stringify(await getExerciseTypeExample(type))
      const scale = await getFirstScaleWithFingering()
      json = json
        .replaceAll('<id of a scale>', scale.scaleId)
        .replaceAll('<id of a scale_fingering>', scale.scaleFingerId)
      for (const [kind, path] of [
        ['strumming_pattern', 'strumming-patterns'],
        ['sweep_drill', 'sweep-drills'],
      ]) {
        if (!json.includes(`<id of a ${kind}>`)) continue
        json = json.replaceAll(`<id of a ${kind}>`, await getFirstLibraryId(path))
      }
      exerciseId = (
        await createExercise({
          name,
          type,
          categoryIds: [category.id],
          payload: JSON.parse(json),
        })
      ).id

      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      await page.goto('/practices/quick')
      await page
        .locator('app-row-card', { hasText: name })
        .getByRole('button', { name: 'Practicar ahora' })
        .click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: '5 min', exact: true }).click()
      await dialog.getByRole('button', { name: 'Empezar' }).click()

      await expect(page.locator(running)).toBeVisible()
      expect(errors).toEqual([])

      // Close the practice, so nothing is left running.
      await page.getByRole('button', { name: 'Terminar', exact: true }).click()
      await page.locator('.star-btn[aria-label="4"]').click()
      await page.getByRole('button', { name: 'Hecho' }).click()
      await expect(page).toHaveURL(/\/practices\/quick$/)
    } finally {
      // A failed run leaves the practice open, which would block the archive.
      const left = /\/practices\/([^/]+)\/execute/.exec(page.url())?.[1]
      if (left) await deletePractice(left)
      if (exerciseId) await deleteExercise(exerciseId)
      await archiveCategory(category.id)
    }
  })
}
