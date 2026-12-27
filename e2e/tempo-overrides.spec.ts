import { test, expect } from '@playwright/test'
import {
  createChordChangesQuickPracticeExercise,
  getExercise,
  getVariationPayloads,
  teardownChordChangesQuickPracticeExercise,
} from './helpers/api'

// ADR-0080 (#583): beats per chord, until now fixed at 4.
test('beats per chord set in the exercise form reach the execution', async ({ page }) => {
  const fixture = await createChordChangesQuickPracticeExercise(`E2E beats ${Date.now()}`)
  try {
    await page.goto(`/exercises/${fixture.exerciseId}/edit`)
    const field = page.locator('[data-field="beatsPerChord"]')
    await expect(field).toContainText('Heredar (4)')
    await field.locator('p-select').click()
    await page.getByRole('option', { name: 'Valor propio' }).click()
    await field.locator('input').press('End')
    await field.locator('input').press('Backspace')
    await page.waitForTimeout(200)
    await field.locator('input').pressSequentially('2')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page).toHaveURL(/\/exercises$/)
    expect((await getExercise(fixture.exerciseId)).payload).toMatchObject({
      overrides: { beatsPerChord: 2 },
    })

    // The variation's own field, which used to be saved and ignored.
    await page.getByText(fixture.exerciseName, { exact: true }).click()
    await page.getByRole('button', { name: 'Nueva variación' }).click()
    await page.locator('#field-var-name').fill('Ocho pulsos')
    const variationField = page.locator('[data-field="beatsPerChord"]')
    await expect(variationField).toContainText('Heredar (2)')
    await variationField.locator('p-select').click()
    await page.getByRole('option', { name: 'Valor propio' }).click()
    await variationField.locator('input').press('End')
    await variationField.locator('input').press('Backspace')
    await page.waitForTimeout(200)
    await variationField.locator('input').pressSequentially('8')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect
      .poll(async () => await getVariationPayloads(fixture.exerciseId))
      .toEqual([{ version: 1, overrides: { beatsPerChord: 8 } }])

    await page.goto('/practices/quick')
    const row = page.locator('app-row-card', { hasText: fixture.exerciseName })
    await row.getByRole('button', { name: 'Practicar ahora' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: '5 min', exact: true }).click()
    await dialog.getByRole('button', { name: 'Empezar' }).click()
    await expect(page.locator('.beat-dot')).toHaveCount(2)

    const finish = page.getByRole('button', { name: 'Terminar', exact: true })
    await finish.click()
    await page.locator('.star-btn[aria-label="5"]').click()
    await page.getByRole('button', { name: 'Hecho' }).click()
    await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
  } finally {
    await teardownChordChangesQuickPracticeExercise(fixture)
  }
})
