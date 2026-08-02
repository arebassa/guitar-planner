import { test, expect } from '@playwright/test'
import {
  createCategory,
  createExercise,
  archiveCategory,
  archiveExercise,
  createFreePractice,
  teardownPracticeFixture,
} from './helpers/api'

// ADR-0053: hard deletion alongside archiving, gated by practice history.
// Exercise/Variation/Practice Template use a single-reason 409 guard;
// Category uses a multi-reason `codes` array. These two entities cover both
// guard shapes end-to-end (real button clicks + real confirm dialog), per
// issue #415's acceptance criteria.

test('deletes an exercise with no practice history', async ({ page }) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E delete category ${suffix}`)
  const exerciseName = `E2E delete exercise ${suffix}`
  const exercise = await createExercise({
    name: exerciseName,
    type: 'free',
    categoryIds: [category.id],
  })

  try {
    await page.goto('/exercises')

    const card = page.locator('app-row-card', { hasText: exerciseName })
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Eliminar' }).click()
    await page.getByRole('button', { name: 'Yes', exact: true }).click()

    await expect(page.getByText(exerciseName, { exact: true })).toHaveCount(0)
  } finally {
    await archiveCategory(category.id)
  }
})

test('blocks deleting an exercise with practice history, with a specific message', async ({
  page,
}) => {
  const suffix = Date.now()
  const namePrefix = `E2E blocked exercise ${suffix}`
  const fixture = await createFreePractice(namePrefix)

  try {
    await page.goto('/exercises')

    const card = page.locator('app-row-card', { hasText: namePrefix })
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Eliminar' }).click()
    await page.getByRole('button', { name: 'Yes', exact: true }).click()

    await expect(
      page.getByText('tiene historial de práctica (archívalo en su lugar)', { exact: false }),
    ).toBeVisible()
    // The exercise is still there — the delete was rejected, not silently ignored.
    await expect(card).toBeVisible()
  } finally {
    await teardownPracticeFixture(fixture)
  }
})

test('deletes a category with none of the 3 blocking conditions', async ({ page }) => {
  const suffix = Date.now()
  const categoryName = `E2E delete category solo ${suffix}`
  const category = await createCategory(categoryName)

  await page.goto('/library/categories')

  const card = page.locator('.category-card', { hasText: categoryName })
  await expect(card).toBeVisible()
  await card.getByRole('button', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()

  await expect(page.getByText(categoryName, { exact: true })).toHaveCount(0)
})

test('blocks deleting a category with tagged exercises, with the specific reason', async ({
  page,
}) => {
  const suffix = Date.now()
  const categoryName = `E2E blocked category ${suffix}`
  const category = await createCategory(categoryName)
  const exercise = await createExercise({
    name: `E2E blocked category exercise ${suffix}`,
    type: 'free',
    categoryIds: [category.id],
  })

  try {
    await page.goto('/library/categories')

    const card = page.locator('.category-card', { hasText: categoryName })
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Eliminar' }).click()
    await page.getByRole('button', { name: 'Yes', exact: true }).click()

    await expect(page.getByText('tiene ejercicios asignados', { exact: false })).toBeVisible()
    // The category is still there — the delete was rejected, not silently ignored.
    await expect(card).toBeVisible()
  } finally {
    await archiveExercise(exercise.id)
    await archiveCategory(category.id)
  }
})
