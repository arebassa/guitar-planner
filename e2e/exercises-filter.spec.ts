import { test, expect } from '@playwright/test'
import { createCategory, createExercise, archiveCategory, archiveExercise } from './helpers/api'

// Regression guard: the sidebar type filter (exercises-page.component.ts's
// `exerciseTypes` array) is hand-maintained, not derived from the domain's
// EXERCISE_TYPES list — 'looper' was wired into every other type-select
// surface (issue #395) but missed here, so there was no way to filter the
// exercises list down to just Looper exercises.
test('the sidebar type filter includes Looper and filters the list down to it', async ({
  page,
}) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E filter category ${suffix}`)
  const looperName = `E2E looper exercise ${suffix}`
  const freeName = `E2E free exercise ${suffix}`

  const looper = await createExercise({
    name: looperName,
    type: 'looper',
    categoryIds: [category.id],
    payload: {
      version: 1,
      mediaSource: { origin: 'uploaded', mediaKind: 'audio', filePath: '' },
      segments: [{ label: null, start: 0, end: 10, repeatCount: 3, playbackRate: 1 }],
    },
  })
  const free = await createExercise({
    name: freeName,
    type: 'free',
    categoryIds: [category.id],
  })

  try {
    await page.goto('/exercises')

    await expect(page.getByText(looperName)).toBeVisible()
    await expect(page.getByText(freeName)).toBeVisible()

    await page.getByRole('button', { name: 'Looper', exact: true }).click()

    await expect(page.getByText(looperName)).toBeVisible()
    await expect(page.getByText(freeName)).toHaveCount(0)
  } finally {
    await archiveExercise(looper.id)
    await archiveExercise(free.id)
    await archiveCategory(category.id)
  }
})
