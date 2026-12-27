import { test, expect } from '@playwright/test'
import { createCategory, archiveCategory, deleteExercise } from './helpers/api'

// Coverage for issue #498 (ADR-0068): the Exercise-level
// instructionsGateRecommended flag in the shared ExerciseFormBaseFieldsComponent
// — disabled without instructions, enabled once instructions are typed, and
// auto-reset back off if instructions are cleared afterward.
test.describe('Instructions Gate flag on the Exercise form (issue #498, ADR-0068)', () => {
  test('the toggle is disabled without instructions, enabled once typed, and persists on save', async ({
    page,
  }) => {
    const suffix = Date.now()
    const categoryName = `E2E instructions gate category ${suffix}`
    const exerciseName = `E2E instructions gate exercise ${suffix}`
    const category = await createCategory(categoryName)

    try {
      await page.goto('/exercises/new/free')
      await page.locator('#field-name').fill(exerciseName)
      await page.locator('#field-difficulty .p-rating-option').nth(2).click()
      await page.locator('#field-categories').click()
      await page
        .locator('li[role="treeitem"]', { hasText: categoryName })
        .locator('.p-tree-node-content')
        .click()
      await page.locator('#field-categories [role="combobox"]').focus()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('tree')).toBeHidden()

      const gateRow = page.locator('div.field', {
        hasText: 'Recomendar leer instrucciones antes de empezar',
      })
      const gateSwitch = gateRow.locator('input[type="checkbox"]')

      // No instructions yet — the toggle can't be turned on.
      await expect(gateSwitch).toBeDisabled()

      await page.locator('#field-instructions .ql-editor').fill('Configura el capo en el traste 3.')

      // Instructions now present — the toggle becomes usable.
      await expect(gateSwitch).toBeEnabled()
      // ADR-0062: clicking the row's own text (not the switch itself)
      // exercises the isToggleSwitchTarget guard seam.
      await gateRow.getByText('Recomendar leer instrucciones antes de empezar').click()
      await expect(gateSwitch).toBeChecked()

      await page.getByRole('button', { name: 'Guardar' }).click()
      await expect(page).toHaveURL(/\/exercises$/)

      const created = await fetch(
        `${process.env['API_URL'] ?? 'http://e2e-backend:3000'}/exercises?categoryId=${category.id}`,
      ).then((r) => r.json() as Promise<{ id: string; instructionsGateRecommended: boolean }[]>)
      expect(created).toHaveLength(1)
      expect(created[0]!.instructionsGateRecommended).toBe(true)

      // Reload the edit form directly — confirms the toggle re-fills correctly
      // from the persisted Exercise, not just that the create payload was right.
      await page.goto(`/exercises/${created[0]!.id}/edit`)
      await expect(gateSwitch).toBeChecked()
    } finally {
      const exercises = await fetch(
        `${process.env['API_URL'] ?? 'http://e2e-backend:3000'}/exercises?categoryId=${category.id}`,
      ).then((r) => r.json() as Promise<{ id: string }[]>)
      for (const ex of exercises) await deleteExercise(ex.id)
      await archiveCategory(category.id)
    }
  })

  test('clearing instructions after saving auto-resets the flag off and disables the toggle again', async ({
    page,
  }) => {
    const suffix = Date.now()
    const categoryName = `E2E instructions gate reset category ${suffix}`
    const exerciseName = `E2E instructions gate reset exercise ${suffix}`
    const category = await createCategory(categoryName)

    try {
      await page.goto('/exercises/new/free')
      await page.locator('#field-name').fill(exerciseName)
      await page.locator('#field-difficulty .p-rating-option').nth(2).click()
      await page.locator('#field-categories').click()
      await page
        .locator('li[role="treeitem"]', { hasText: categoryName })
        .locator('.p-tree-node-content')
        .click()
      await page.locator('#field-categories [role="combobox"]').focus()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('tree')).toBeHidden()

      await page.locator('#field-instructions .ql-editor').fill('Instrucciones iniciales.')

      const gateRow = page.locator('div.field', {
        hasText: 'Recomendar leer instrucciones antes de empezar',
      })
      const gateSwitch = gateRow.locator('input[type="checkbox"]')
      // ADR-0062: clicking the row's own text (not the switch itself)
      // exercises the isToggleSwitchTarget guard seam.
      await gateRow.getByText('Recomendar leer instrucciones antes de empezar').click()
      await expect(gateSwitch).toBeChecked()

      // Clear the instructions editor entirely — the flag must auto-reset,
      // not silently stay true with nothing to gate on. Real keystrokes
      // (not .fill('')) — Quill's clear-to-empty output varies by how it
      // was cleared (can settle on `<p></p>`, no `<br>`), which is exactly
      // what hasInstructions()'s stripped-text check exists to catch.
      const editor = page.locator('#field-instructions .ql-editor')
      await editor.click()
      await page.keyboard.press('ControlOrMeta+A')
      await page.keyboard.press('Delete')

      await expect(gateSwitch).not.toBeChecked()
      await expect(gateSwitch).toBeDisabled()
    } finally {
      const exercises = await fetch(
        `${process.env['API_URL'] ?? 'http://e2e-backend:3000'}/exercises?categoryId=${category.id}`,
      ).then((r) => r.json() as Promise<{ id: string }[]>)
      for (const ex of exercises) await deleteExercise(ex.id)
      await archiveCategory(category.id)
    }
  })
})
