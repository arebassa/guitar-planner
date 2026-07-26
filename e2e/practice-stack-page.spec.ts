import { test, expect } from '@playwright/test'
import {
  createCategory,
  createExercise,
  archiveExercise,
  archiveCategory,
  createPinnedTemplate,
  archiveTemplate,
  generatePractice,
  deletePractice,
  updatePracticeSchedule,
} from './helpers/api'

// Practice cards on /practices now show the generating Template's name as
// the primary heading and the scheduling label as a small pill (issue #428,
// ADR-0057) — captured at generation time, not a live join through
// templateId, so renaming the template afterwards must not change what's
// already shown here.
function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

test("today's practice card shows the template name as a heading and the label as a pill", async ({
  page,
}) => {
  const suffix = Date.now()
  const templateName = `E2E template name ${suffix}`
  const category = await createCategory(`E2E practice-stack category ${suffix}`)
  const exercise = await createExercise({
    name: `E2E practice-stack exercise ${suffix}`,
    type: 'free',
    categoryIds: [category.id],
  })
  const template = await createPinnedTemplate(templateName, exercise.id)
  const practice = await generatePractice(template.id)
  await updatePracticeSchedule(practice.id, localDateStr(new Date()), 'Mañana')

  try {
    await page.goto('/practices')

    const card = page.locator('.scheduled-card', { hasText: templateName })
    await expect(card).toBeVisible()
    await expect(card.locator('.scheduled-card__name')).toHaveText(templateName)
    await expect(card.locator('.scheduled-card__label-pill')).toHaveText('Mañana')
  } finally {
    await deletePractice(practice.id)
    await archiveTemplate(template.id)
    await archiveExercise(exercise.id)
    await archiveCategory(category.id)
  }
})
