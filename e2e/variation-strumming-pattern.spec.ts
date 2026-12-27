import { test, expect } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createExercise,
  deleteExercise,
  createStrummingPattern,
  deleteStrummingPattern,
  updateStrummingPatternCells,
  getVariations,
  createPinnedTemplate,
  deleteTemplate,
  generatePractice,
  deletePractice,
  openExecution,
} from './helpers/api'

// Issue #546 (ADR-0076): a strumming Variation can override the Exercise's
// pattern, and the Practice executes its own copy of it.
test("executes the Variation's pattern as it was when the practice was generated", async ({
  page,
}) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E variation pattern category ${suffix}`)
  // The helper's patterns have 2 strokes.
  const basePattern = await createStrummingPattern(`E2E base pattern ${suffix}`)
  const otherPattern = await createStrummingPattern(`E2E other pattern ${suffix}`)
  await updateStrummingPatternCells(otherPattern.id, [
    { beat: 1, stroke: 'down' },
    { beat: 2, stroke: 'down' },
    { beat: 3, stroke: 'up' },
  ])
  const exerciseName = `E2E variation pattern exercise ${suffix}`
  const exercise = await createExercise({
    name: exerciseName,
    type: 'strumming',
    categoryIds: [category.id],
    payload: { version: 2, strummingPatternId: basePattern.id },
  })
  let templateId: string | undefined
  let practiceId: string | undefined

  try {
    await page.goto('/exercises')
    await page.getByText(exerciseName).click()
    await page.getByRole('button', { name: 'Nueva variación' }).click()
    await page.locator('#field-var-name').fill('Other pattern')
    await page.locator('p-select:has(#field-var-strumming-pattern)').click()
    await page.getByRole('option', { name: otherPattern.name }).click()
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('cell', { name: 'Other pattern' })).toBeVisible()

    const [variation] = await getVariations(exercise.id)
    templateId = (
      await createPinnedTemplate(
        `E2E variation pattern template ${suffix}`,
        exercise.id,
        0,
        variation.id,
      )
    ).id
    practiceId = (await generatePractice(templateId)).id
    await updateStrummingPatternCells(otherPattern.id, [{ beat: 1, stroke: 'down' }])

    await openExecution(page, practiceId)
    await expect(page.locator('.grid-cell--active')).toHaveCount(3)
  } finally {
    if (practiceId) await deletePractice(practiceId)
    if (templateId) await deleteTemplate(templateId)
    await deleteExercise(exercise.id)
    await deleteStrummingPattern(basePattern.id)
    await deleteStrummingPattern(otherPattern.id)
    await archiveCategory(category.id)
  }
})
