import { test, expect, type Page } from '@playwright/test'
import {
  createCategory,
  createChord,
  createCagedFingering,
  createExercise,
  archiveExercise,
  archiveCategory,
  deleteChord,
} from './helpers/api'

// Golden path for the `caged` ExerciseType (issue #416, ADR-0054): creating
// the exercise only allows shapes the selected Chord already has tagged via
// ChordFingering.cagedShape, and the type is wired into the same
// hand-maintained surfaces (filter chips, type-select dialog) as every other
// type (issue #395 pattern).

async function fillBaseFields(page: Page, name: string, categoryName: string): Promise<void> {
  await page.locator('#field-name').fill(name)
  // p-rating: 5 star options, clicking the 3rd sets difficulty=3.
  await page.locator('#field-difficulty .p-rating-option').nth(2).click()
  await page.locator('#field-categories').click()
  await page
    .locator('li[role="treeitem"]', { hasText: categoryName })
    .locator('.p-tree-node-content')
    .click()
  await page.keyboard.press('Escape')
}

test('creating a caged exercise only allows CAGED shapes the chord already has tagged', async ({
  page,
}) => {
  const suffix = Date.now()
  const name = `E2E caged ${suffix}`
  const categoryName = `E2E caged category ${suffix}`
  const chordName = `E2E caged chord ${suffix}`

  const category = await createCategory(categoryName)
  const chord = await createChord(chordName)
  await createCagedFingering(chord.id, 'C')

  try {
    await page.goto('/exercises/new/caged')
    await fillBaseFields(page, name, categoryName)

    const chordInput = page.locator('#field-chord input[role="combobox"]')
    await chordInput.click()
    await chordInput.fill(chordName)
    const escaped = chordName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const option = page.locator('.p-autocomplete-option', { hasText: new RegExp(`^${escaped}$`) })
    await expect(option).toBeVisible()
    await option.click()

    // Regression: p-autoComplete needs optionLabel (not the removed `field`
    // input) to render the selected Chord object as its name instead of
    // "[object Object]".
    await expect(chordInput).toHaveValue(chordName)

    const shapeCards = page.locator('.shape-card')
    await expect(shapeCards).toHaveCount(5)

    // Template order matches CAGED_SHAPE_LETTERS: C, A, G, E, D — only 'C' is tagged.
    await expect(shapeCards.nth(0).locator('input[type="checkbox"]')).toBeEnabled()
    await expect(shapeCards.nth(1).locator('input[type="checkbox"]')).toBeDisabled()
    await expect(shapeCards.nth(2).locator('input[type="checkbox"]')).toBeDisabled()
    await expect(shapeCards.nth(3).locator('input[type="checkbox"]')).toBeDisabled()
    await expect(shapeCards.nth(4).locator('input[type="checkbox"]')).toBeDisabled()

    await expect(page.getByRole('button', { name: 'Guardar' })).toBeDisabled()

    await shapeCards.nth(0).locator('.shape-card__header').click()

    // Regression: .shape-card had min-width but no max-width, so with only
    // one shape selected (nothing else in its flex-wrap row to share space
    // with) the diagram stretched to ~300px instead of the ~72-180px used
    // by every other app-chord-diagram consumer in the app.
    const diagramBox = await shapeCards.nth(0).locator('app-chord-diagram').boundingBox()
    expect(diagramBox).not.toBeNull()
    expect(diagramBox!.width).toBeLessThanOrEqual(180)
    expect(diagramBox!.width).toBeGreaterThan(80)

    await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()

    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect(page).toHaveURL(/\/exercises$/)
    await expect(page.getByText(name)).toBeVisible()
  } finally {
    const exercises = await fetch(
      `${process.env['API_URL'] ?? 'http://e2e-backend:3000'}/exercises?categoryId=${category.id}`,
    ).then((r) => r.json() as Promise<{ id: string }[]>)
    for (const ex of exercises) await archiveExercise(ex.id)
    await archiveCategory(category.id)
    await deleteChord(chord.id)
  }
})

test('custom sequence order shows the selected shapes as reorderable items', async ({ page }) => {
  const suffix = Date.now()
  const categoryName = `E2E caged custom order category ${suffix}`
  const chordName = `E2E caged custom order chord ${suffix}`

  const category = await createCategory(categoryName)
  const chord = await createChord(chordName)
  await createCagedFingering(chord.id, 'C')
  await createCagedFingering(chord.id, 'A')

  try {
    await page.goto('/exercises/new/caged')
    await fillBaseFields(page, `E2E caged custom order ${suffix}`, categoryName)

    const chordInput = page.locator('#field-chord input[role="combobox"]')
    await chordInput.click()
    await chordInput.fill(chordName)
    const escaped = chordName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    await page.locator('.p-autocomplete-option', { hasText: new RegExp(`^${escaped}$`) }).click()

    const shapeCards = page.locator('.shape-card')
    await shapeCards.nth(0).locator('.shape-card__header').click() // C
    await shapeCards.nth(1).locator('.shape-card__header').click() // A

    // Matches either the translated label or the raw i18n key: sequenceTypeOptions'
    // labels used to resolve via t.instant() in a class-field initializer,
    // before the async-loaded translation file could possibly have arrived on
    // a cold page load — fixed separately (see the i18n test below);
    // decoupled from here rather than relied upon.
    await page
      .getByRole('button', { name: /^(Orden personalizado|exercise\.caged\.sequence_custom)$/ })
      .click()

    // Regression: p-orderlist needs its item template's <ng-template> to
    // carry a #item reference variable (PrimeNG v21 queries it by that
    // exact name) — without it, itemTemplate stays undefined and the list
    // renders empty rows with no way to tell which shape is which.
    const items = page.locator('.p-listbox-option')
    await expect(items).toHaveCount(2)
    await expect(items.nth(0)).toHaveText('C')
    await expect(items.nth(1)).toHaveText('A')
  } finally {
    const exercises = await fetch(
      `${process.env['API_URL'] ?? 'http://e2e-backend:3000'}/exercises?categoryId=${category.id}`,
    ).then((r) => r.json() as Promise<{ id: string }[]>)
    for (const ex of exercises) await archiveExercise(ex.id)
    await archiveCategory(category.id)
    await deleteChord(chord.id)
  }
})

test('sequence-type and advance-mode buttons show translated text on a fresh page load, not raw i18n keys', async ({
  page,
}) => {
  const suffix = Date.now()
  const categoryName = `E2E caged i18n category ${suffix}`
  const chordName = `E2E caged i18n chord ${suffix}`

  const category = await createCategory(categoryName)
  const chord = await createChord(chordName)
  await createCagedFingering(chord.id, 'C')

  try {
    // A genuinely fresh navigation — this is the exact scenario the bug
    // needs: sequenceTypeOptions/advanceModeOptions used to resolve their
    // labels once via t.instant() in a class-field initializer, a
    // synchronous read that runs at component construction time, before the
    // async-loaded translation file could possibly have arrived. jsdom-based
    // unit tests can't reproduce this — there's no real async HTTP load to
    // race against.
    await page.goto('/exercises/new/caged')
    await fillBaseFields(page, `E2E caged i18n ${suffix}`, categoryName)

    const chordInput = page.locator('#field-chord input[role="combobox"]')
    await chordInput.click()
    await chordInput.fill(chordName)
    const escaped = chordName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    await page.locator('.p-autocomplete-option', { hasText: new RegExp(`^${escaped}$`) }).click()

    const sequenceTypeGroup = page.locator('#field-sequence-type')
    const advanceModeGroup = page.locator('#field-advance-mode')
    await expect(sequenceTypeGroup.getByText('Orden CAGED')).toBeVisible()
    await expect(sequenceTypeGroup.getByText('Orden personalizado')).toBeVisible()
    await expect(sequenceTypeGroup.getByText('Aleatorio', { exact: true })).toBeVisible()
    await expect(advanceModeGroup).not.toContainText('exercise.caged')
  } finally {
    const exercises = await fetch(
      `${process.env['API_URL'] ?? 'http://e2e-backend:3000'}/exercises?categoryId=${category.id}`,
    ).then((r) => r.json() as Promise<{ id: string }[]>)
    for (const ex of exercises) await archiveExercise(ex.id)
    await archiveCategory(category.id)
    await deleteChord(chord.id)
  }
})

test('the sidebar type filter includes CAGED and filters the list down to it', async ({ page }) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E caged filter category ${suffix}`)
  const chord = await createChord(`E2E caged filter chord ${suffix}`)
  await createCagedFingering(chord.id, 'A')

  const cagedName = `E2E caged filter exercise ${suffix}`
  const freeName = `E2E free filter exercise ${suffix}`

  const caged = await createExercise({
    name: cagedName,
    type: 'caged',
    categoryIds: [category.id],
    payload: {
      version: 1,
      chordId: chord.id,
      selectedShapes: ['A'],
      sequenceType: 'fixed',
      advanceMode: 'manual',
      beatsPerShape: 4,
    },
  })
  const free = await createExercise({
    name: freeName,
    type: 'free',
    categoryIds: [category.id],
  })

  try {
    await page.goto('/exercises')

    await expect(page.getByText(cagedName)).toBeVisible()
    await expect(page.getByText(freeName)).toBeVisible()

    await page.getByRole('button', { name: 'CAGED', exact: true }).click()

    await expect(page.getByText(cagedName)).toBeVisible()
    await expect(page.getByText(freeName)).toHaveCount(0)
  } finally {
    await archiveExercise(caged.id)
    await archiveExercise(free.id)
    await archiveCategory(category.id)
    await deleteChord(chord.id)
  }
})

// #561: the API requires beatsPerShape in both advance modes.
test('a caged exercise with manual advance can be created and edited', async ({ page }) => {
  const suffix = Date.now()
  const name = `E2E caged manual ${suffix}`
  const categoryName = `E2E caged manual category ${suffix}`
  const chordName = `E2E caged manual chord ${suffix}`
  const category = await createCategory(categoryName)
  const chord = await createChord(chordName)
  await createCagedFingering(chord.id, 'C')
  let exerciseId: string | null = null

  try {
    await page.goto('/exercises/new/caged')
    await fillBaseFields(page, name, categoryName)
    const chordInput = page.locator('#field-chord input[role="combobox"]')
    await chordInput.click()
    await chordInput.fill(chordName)
    await page.locator('.p-autocomplete-option', { hasText: chordName }).click()
    await page.locator('.shape-card').nth(0).locator('.shape-card__header').click()
    await page.locator('#field-advance-mode').getByText('Manual', { exact: true }).click()

    const saved = page.waitForResponse(
      (r) => r.url().endsWith('/exercises') && r.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Guardar' }).click()
    const response = await saved
    expect(response.status()).toBe(201)
    exerciseId = ((await response.json()) as { id: string }).id

    await page.goto(`/exercises/${exerciseId}/edit`)
    await expect(chordInput).toHaveValue(chordName)
    const updated = page.waitForResponse(
      (r) => r.url().endsWith(`/exercises/${exerciseId}`) && r.request().method() !== 'GET',
    )
    await page.getByRole('button', { name: 'Guardar' }).click()
    expect((await updated).status()).toBe(200)
  } finally {
    if (exerciseId) await archiveExercise(exerciseId)
    await archiveCategory(category.id)
    await deleteChord(chord.id)
  }
})
