import { test, expect } from '@playwright/test'
import {
  createCategory,
  createExercise,
  deleteExercise,
  archiveCategory,
  createScaleType,
  deleteScaleType,
  createScale,
  deleteScale,
  createTriadShapeDrill,
  deleteTriadShapeDrill,
} from './helpers/api'

// Issue #536 — library actions uniformization: block-on-use delete (previously
// Scales only warned and deleted anyway), the new "Ver" row-click-to-edit
// behavior on Fluidez/Progresiones diatónicas, and the new Duplicar action on
// Escalas. One visible case of each, per the issue's acceptance criteria —
// the equivalent backend behavior for every other converted entity is
// covered by backend unit/integration tests instead.

test('blocks deleting a scale referenced by an exercise, with a specific message', async ({
  page,
}) => {
  const suffix = Date.now()
  const scaleType = await createScaleType(`E2E blocked type ${suffix}`)
  const scale = await createScale('C', scaleType.id)
  const category = await createCategory(`E2E blocked scale category ${suffix}`)
  const exercise = await createExercise({
    name: `E2E blocked scale exercise ${suffix}`,
    type: 'scales',
    categoryIds: [category.id],
    payload: {
      version: 1,
      scaleId: scale.id,
      scaleFingerId: null,
      displayMode: 'note',
      direction: 'both',
    },
  })

  try {
    await page.goto('/library/scales')

    const card = page.locator('app-row-card', { hasText: scale.name })
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Eliminar' }).click()
    await page.getByRole('button', { name: 'Yes', exact: true }).click()

    await expect(page.getByText('usado por 1 ejercicio(s).', { exact: false })).toBeVisible()
    // The scale is still there — the delete was rejected, not silently ignored.
    await expect(card).toBeVisible()
  } finally {
    await deleteExercise(exercise.id)
    await archiveCategory(category.id)
    await deleteScale(scale.id)
    await deleteScaleType(scaleType.id)
  }
})

test('clicking a row in Fluidez (triad shape drills) navigates straight to its edit page', async ({
  page,
}) => {
  const suffix = Date.now()
  const drillName = `E2E ver fluidez ${suffix}`
  const drill = await createTriadShapeDrill(drillName)

  try {
    await page.goto('/library/triad-shape-drills')

    const card = page.locator('app-row-card', { hasText: drillName })
    await expect(card).toBeVisible()
    await card.locator('.row-card__title').click()

    await expect(page).toHaveURL(new RegExp(`/library/triad-shape-drills/${drill.id}/edit$`))
    await expect(page.locator('#drill-name')).toHaveValue(drillName)
  } finally {
    await deleteTriadShapeDrill(drill.id)
  }
})

test('duplicating a scale creates a copy and opens it for editing', async ({ page }) => {
  const suffix = Date.now()
  const scaleType = await createScaleType(`E2E dup type ${suffix}`)
  const scale = await createScale('D', scaleType.id)
  let copyId: string | undefined

  try {
    await page.goto('/library/scales')

    const card = page.locator('app-row-card', { hasText: scale.name })
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Duplicar' }).click()

    await expect(page).toHaveURL(/\/library\/scales\/[^/]+\/edit$/)
    const match = /\/library\/scales\/([^/]+)\/edit$/.exec(page.url())
    copyId = match?.[1]
    expect(copyId).toBeTruthy()
    expect(copyId).not.toBe(scale.id)
  } finally {
    if (copyId) await deleteScale(copyId)
    await deleteScale(scale.id)
    await deleteScaleType(scaleType.id)
  }
})
