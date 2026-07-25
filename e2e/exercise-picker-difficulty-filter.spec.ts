import { test, expect } from '@playwright/test'
import { createCategory, createExercise, archiveExercise, archiveCategory } from './helpers/api'

// Regression coverage for issue #422: the Difficulty filter in the exercise
// picker dialog (opened from a template's pinned block) was consolidated
// onto the shared app-difficulty-filter component — previously its own
// numeric 1..5 chip implementation, and selectedDifficulties changed from
// number[] to Set<number> to match the other two consumers.
test('the exercise picker dialog Difficulty filter narrows results to the selected star value', async ({
  page,
}) => {
  const suffix = Date.now()
  const categoryName = `E2E picker filter category ${suffix}`
  const easyName = `E2E picker filter easy ${suffix}`
  const hardName = `E2E picker filter hard ${suffix}`

  const category = await createCategory(categoryName)
  const easy = await createExercise({
    name: easyName,
    type: 'free',
    categoryIds: [category.id],
    difficulty: 2,
  })
  const hard = await createExercise({
    name: hardName,
    type: 'free',
    categoryIds: [category.id],
    difficulty: 4,
  })

  try {
    await page.goto('/templates/new')

    // A new template starts with one block already added; switch it to
    // pinned mode to reveal the "Seleccionar ejercicio..." trigger.
    await page.locator('button:has(.pi-thumbtack)').first().click()
    await page.getByRole('button', { name: 'Seleccionar ejercicio...' }).click()

    const easyRow = page.locator('.exercise-row', { hasText: easyName })
    const hardRow = page.locator('.exercise-row', { hasText: hardName })
    await expect(easyRow).toBeVisible()
    await expect(hardRow).toBeVisible()

    await page.getByRole('button', { name: '4 estrellas', exact: true }).click()

    await expect(hardRow).toBeVisible()
    await expect(easyRow).toHaveCount(0)

    await hardRow.click()

    // Dialog closes and the block now shows the selected exercise's name.
    await expect(page.getByText(hardName).first()).toBeVisible()
  } finally {
    await archiveExercise(easy.id)
    await archiveExercise(hard.id)
    await archiveCategory(category.id)
  }
})
