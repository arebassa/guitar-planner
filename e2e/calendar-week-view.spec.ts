import { test, expect } from '@playwright/test'
import {
  createCategory,
  createExercise,
  createPinnedTemplate,
  generatePractice,
  updatePracticeSchedule,
  deletePractice,
  deleteTemplate,
  deleteExercise,
  archiveCategory,
} from './helpers/api'

// Coverage for the calendar week-view chip redesign (ADR-0074): week view shows
// label, snapshotTemplateName, duration and exercise count on every chip with
// no adaptive truncation — month view keeps its existing compact, template-less
// chip (ADR-0057) unchanged.

function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

test('week view shows label, template name, duration and exercise count on the chip; month view hides the template name', async ({
  page,
}) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E calendar week category ${suffix}`)
  const exercise = await createExercise({
    name: `E2E calendar week exercise ${suffix}`,
    type: 'free',
    categoryIds: [category.id],
  })
  const templateName = `E2E calendar week template ${suffix}`
  const template = await createPinnedTemplate(templateName, exercise.id)
  const practice = await generatePractice(template.id)
  // Kept to 14 chars or fewer (last 6 digits of the timestamp) so it renders
  // in full, unlike the template name assertion below — chipLabelText()
  // truncates anything longer, unchanged by this redesign (see the spec).
  const labelText = `E2E${String(suffix).slice(-6)}`
  await updatePracticeSchedule(practice.id, todayStr(), labelText)

  try {
    await page.goto('/calendar')
    await page.getByRole('button', { name: 'Semana' }).click()

    // Locate by template name (never truncated) rather than the label,
    // which — being 9 chars here — is itself right at the boundary the
    // adaptive-count-drop rule keys off; the template/duration/count
    // assertions below are what actually exercise this redesign.
    const weekChip = page.locator('.practice-chip', { hasText: templateName })
    await expect(weekChip).toBeVisible()
    await expect(weekChip).toHaveClass(/practice-chip--week/)
    await expect(weekChip.locator('.chip-label')).toHaveText(labelText)
    await expect(weekChip.locator('.chip-template')).toHaveText(templateName)
    await expect(weekChip.locator('.chip-metric')).toHaveCount(2) // duration + exercise count
    await expect(weekChip.locator('.chip-rating')).toHaveCount(0) // pending — never rated yet

    // Month view: same practice, no template name (ADR-0057, narrowed by ADR-0074 to month only)
    await page.getByRole('button', { name: 'Mes' }).click()
    const monthChip = page.locator('.practice-chip', { hasText: labelText })
    await expect(monthChip).toBeVisible()
    await expect(monthChip).not.toHaveClass(/practice-chip--week/)
    await expect(monthChip.locator('.chip-template')).toHaveCount(0)
  } finally {
    await deletePractice(practice.id)
    await deleteTemplate(template.id)
    await deleteExercise(exercise.id)
    await archiveCategory(category.id)
  }
})
