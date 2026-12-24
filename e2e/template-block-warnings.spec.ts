import { test, expect } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createExercise,
  deleteExercise,
  createCategoryTemplate,
  deleteTemplate,
  blockExercise,
} from './helpers/api'

// Issue #550: the warnings of a template count what generation would pick, so a
// category whose only exercise is temporarily blocked is reported as empty.
test('warns about a category block whose exercises are all blocked', async ({ page }) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E warnings category ${suffix}`)
  const templateName = `E2E warnings template ${suffix}`
  const exercise = await createExercise({
    name: `E2E warnings exercise ${suffix}`,
    type: 'free',
    categoryIds: [category.id],
  })
  await blockExercise(exercise.id, '2999-01-01T00:00:00.000Z')
  const template = await createCategoryTemplate(templateName, category.id)

  try {
    await page.goto('/templates')
    await page.getByPlaceholder('Buscar').fill(templateName)
    await page.getByRole('cell', { name: templateName }).click()

    await expect(page.locator('.warning-item')).toContainText('0/1 ejercicios disponibles')
  } finally {
    await deleteTemplate(template.id)
    await deleteExercise(exercise.id)
    await archiveCategory(category.id)
  }
})
