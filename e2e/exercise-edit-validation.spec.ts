import { test, expect } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createExercise,
  deleteExercise,
  createLibraryDrill,
  deleteLibraryDrill,
  getFirstScaleWithFingering,
} from './helpers/api'

// Issue #650: an exercise that already is complete must be savable after editing it.
for (const type of ['scales', 'triad_changes'] as const) {
  test(`editing a ${type} exercise can be saved`, async ({ page }) => {
    const name = `E2E edit ${type} ${Date.now()}`
    const scale = await getFirstScaleWithFingering()
    const drillId =
      type === 'triad_changes'
        ? await createLibraryDrill('triad-drills', `${name} drill`, scale.scaleId)
        : null
    const category = await createCategory(`${name} category`)
    const exercise = await createExercise({
      name,
      type,
      categoryIds: [category.id],
      difficulty: 2,
      payload: drillId
        ? { version: 1, triadDrillId: drillId }
        : {
            version: 1,
            scaleId: scale.scaleId,
            scaleFingerId: null,
            displayMode: 'note',
            direction: 'both',
          },
    })
    try {
      await page.goto(`/exercises/${exercise.id}/edit`)
      const nameField = page.locator('#field-name')
      await expect(nameField).toHaveValue(name)
      await nameField.fill(`${name} edited`)

      const save = page.getByRole('button', { name: 'Guardar' })
      await expect(save).toBeEnabled()
      await save.click()
      await expect(page).toHaveURL(/\/exercises$/)
    } finally {
      await deleteExercise(exercise.id)
      if (drillId) await deleteLibraryDrill('triad-drills', drillId)
      await archiveCategory(category.id)
    }
  })
}
