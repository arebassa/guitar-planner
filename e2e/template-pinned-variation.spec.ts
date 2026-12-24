import { test, expect } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createExercise,
  deleteExercise,
  deletePractice,
  deleteTemplate,
  createVariation,
  findTemplateByName,
  generatePractice,
  getPractice,
  updateVariationBpm,
} from './helpers/api'

// Issue #545 (ADR-0075): a pinned block can prescribe a Variation, and the
// generated Practice keeps the configuration it had at generation time.
test('pins a Variation in a template and freezes it in the generated practice', async ({
  page,
}) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E pinned variation category ${suffix}`)
  const exerciseName = `E2E pinned variation exercise ${suffix}`
  const templateName = `E2E pinned variation template ${suffix}`
  const exercise = await createExercise({
    name: exerciseName,
    type: 'free',
    categoryIds: [category.id],
    bpm: 60,
  })
  const variation = await createVariation(exercise.id, { name: 'Faster', bpm: 90 })

  let templateId: string | undefined
  let practiceId: string | undefined

  try {
    await page.goto('/templates/new')
    await page.locator('#field-tpl-name').fill(templateName)
    await page.locator('button:has(.pi-thumbtack)').first().click()
    await page.getByRole('button', { name: 'Seleccionar ejercicio...' }).click()
    await page.locator('.exercise-row', { hasText: exerciseName }).click()

    await page.locator('.block-variation-select').click()
    await page.getByRole('option', { name: 'Faster' }).click()
    await page.getByRole('button', { name: 'Guardar' }).first().click()
    await expect(page).toHaveURL(/\/templates$/)

    const template = await findTemplateByName(templateName)
    templateId = template.id
    const practice = await generatePractice(template.id)
    practiceId = practice.id
    await updateVariationBpm(exercise.id, variation.id, 140)

    const [planned] = (await getPractice(practice.id)).plannedExercises
    expect(planned).toMatchObject({
      variationId: variation.id,
      snapshotVariationName: 'Faster',
      snapshotBpm: 90,
    })

    await page.goto(`/templates/${template.id}/edit`)
    await expect(page.locator('.block-variation-select')).toContainText('Faster')
  } finally {
    if (practiceId) await deletePractice(practiceId)
    if (templateId) await deleteTemplate(templateId)
    await deleteExercise(exercise.id)
    await archiveCategory(category.id)
  }
})
