import { test, expect } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  deleteExercise,
  createMetronomePreset,
  deleteMetronomePreset,
} from './helpers/api'

// Coverage for issue #452 (ADR-0064): assigning a MetronomePreset to an
// Exercise via the shared ExerciseFormBaseFieldsComponent picker (next to
// BPM, not under "Opciones avanzadas" — see the UI layout follow-up), and
// overriding it on a Variation via the shared VariationFormComponent —
// resolvedMetronomePresetId (Variation override, falling back to Exercise)
// mirrors the existing bpm/resolvedBpm pattern exactly.
test('assigns a Metronome Preset to an exercise via the form, and a Variation override wins over it', async ({
  page,
}) => {
  const suffix = Date.now()
  const categoryName = `E2E metronome assignment category ${suffix}`
  const exerciseName = `E2E metronome assignment exercise ${suffix}`
  const presetAName = `E2E metronome assignment preset A ${suffix}`
  const presetBName = `E2E metronome assignment preset B ${suffix}`
  const variationName = `E2E metronome assignment variation ${suffix}`

  const category = await createCategory(categoryName)
  const presetA = await createMetronomePreset(presetAName)
  const presetB = await createMetronomePreset(presetBName)

  try {
    // Assign presetA to a new free exercise via the picker next to BPM
    await page.goto('/exercises/new/free')
    await page.locator('#field-name').fill(exerciseName)
    // p-rating: 5 star options, clicking the 3rd sets difficulty=3.
    await page.locator('#field-difficulty .p-rating-option').nth(2).click()
    await page.locator('#field-categories').click()
    await page
      .locator('li[role="treeitem"]', { hasText: categoryName })
      .locator('.p-tree-node-content')
      .click()
    // A blind Escape doesn't close this multi-select treeselect's overlay —
    // it only works once the combobox itself is focused first (verified
    // directly: aria-expanded flips to "false" and the panel fully detaches
    // ~300-400ms later). Its overlay covers the top of the page while open,
    // so closing it deterministically here matters before anything below it
    // (the metronome preset picker, Guardar) can be reliably clicked.
    await page.locator('#field-categories [role="combobox"]').focus()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('tree')).toBeHidden()

    await page.locator('#field-metronome-preset').click()
    await page.getByRole('option', { name: presetAName }).click()

    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page).toHaveURL(/\/exercises$/)

    // Open the detail view: the assigned preset is persisted and displayed
    await page.locator('app-row-card', { hasText: exerciseName }).click()
    await expect(page.getByText(presetAName)).toBeVisible()

    // Add a Variation overriding with presetB via the shared variation form
    await page.getByRole('button', { name: 'Nueva variación' }).click()
    await page.locator('#field-var-name').fill(variationName)
    await page.locator('#field-var-metronome-preset').click()
    await page.getByRole('option', { name: presetBName }).click()
    await page.getByRole('button', { name: 'Guardar' }).click()

    // The variation row shows the overriding preset, not the exercise-level one
    const varRow = page.locator('tr', { hasText: variationName })
    await expect(varRow.getByText(presetBName)).toBeVisible()
    await expect(varRow.getByText(presetAName)).toHaveCount(0)
  } finally {
    const exercises = await fetch(
      `${process.env['API_URL'] ?? 'http://e2e-backend:3000'}/exercises?categoryId=${category.id}`,
    ).then((r) => r.json() as Promise<{ id: string }[]>)
    for (const ex of exercises) await deleteExercise(ex.id)
    await archiveCategory(category.id)
    // Only reachable once no Exercise/Variation references the preset anymore
    // (delete-in-use guard, mirrors DeleteStrummingPattern's precedent).
    await deleteMetronomePreset(presetA.id)
    await deleteMetronomePreset(presetB.id)
  }
})
