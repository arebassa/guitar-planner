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

test('the Categories filter section collapses, shows the active category when collapsed, and stays collapsed on reload', async ({
  page,
}) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E collapse category ${suffix}`)
  const exerciseName = `E2E collapse exercise ${suffix}`
  const exercise = await createExercise({
    name: exerciseName,
    type: 'free',
    categoryIds: [category.id],
  })

  // role=button + substring name (not getByText/exact) to disambiguate from the top nav's own
  // "Categorías" menu item, and to keep matching the same header element across its two label
  // states ("Categorías" / "Categorías (<name>)") — toHaveText below checks the exact label.
  const header = page.getByRole('button', { name: 'Categorías', exact: false })
  const categoryNode = page.getByText(category.name, { exact: true })

  try {
    await page.goto('/exercises')

    // Expanded by default: header is generic and the tree is visible
    await expect(header).toBeVisible()
    await expect(header).toHaveAttribute('aria-expanded', 'true')
    await expect(header).toHaveText('Categorías')
    await expect(categoryNode).toBeVisible()

    // Selecting a category does not collapse the section
    await categoryNode.click()
    await expect(header).toHaveText('Categorías')

    // Collapsing hides the tree and, since a category is active, shows its name in the header
    // — same unified "Label (summary)" format used by every other filter section (issue #435).
    await header.click()
    await expect(categoryNode).toHaveCount(0)
    await expect(header).toHaveText(`Categorías (${category.name})`)
    await expect(header).toHaveAttribute('aria-expanded', 'false')

    // Collapsed state persists across reloads; the category selection itself does not
    await page.reload()
    await expect(categoryNode).toHaveCount(0)
    await expect(header).toHaveText('Categorías')

    // Expanding again reveals the tree
    await header.click()
    await expect(categoryNode).toBeVisible()
  } finally {
    await archiveExercise(exercise.id)
    await archiveCategory(category.id)
  }
})

test('the Dificultad filter section collapses, shows a count when active, and stays collapsed on reload', async ({
  page,
}) => {
  // Difficulty chips are static (values 1-5, not data-dependent) — no exercise/category
  // fixtures needed, this test only exercises the sidebar section itself.
  const header = page.getByRole('button', { name: 'Dificultad', exact: false })
  const chip2 = page.getByRole('button', { name: '2 estrellas', exact: true })
  const chip4 = page.getByRole('button', { name: '4 estrellas', exact: true })

  await page.goto('/exercises')

  // Expanded by default: header is generic and the chips are visible
  await expect(header).toBeVisible()
  await expect(header).toHaveAttribute('aria-expanded', 'true')
  await expect(header).toHaveText('Dificultad')
  await expect(chip2).toBeVisible()

  // Selecting chips does not collapse the section
  await chip2.click()
  await chip4.click()
  await expect(header).toHaveText('Dificultad')

  // Collapsing hides the chips and shows the active count in the header
  await header.click()
  await expect(chip2).toHaveCount(0)
  await expect(header).toHaveText('Dificultad (2)')
  await expect(header).toHaveAttribute('aria-expanded', 'false')

  // Collapsed state persists across reloads; the selection itself does not
  await page.reload()
  await expect(chip2).toHaveCount(0)
  await expect(header).toHaveText('Dificultad')

  // Expanding again reveals the chips
  await header.click()
  await expect(chip2).toBeVisible()
})
