import { test, expect, type Page } from '@playwright/test'
import {
  createFretboardNotesPractice,
  getExercise,
  getVariationPayloads,
  teardownFretboardNotesPractice,
  type FretboardDrillFixture,
} from './helpers/api'

// ADR-0080 (#577): change a library drill for one exercise or variation.
test.describe('Fretboard Notes overrides', () => {
  let fixture: FretboardDrillFixture

  test.beforeEach(async () => {
    fixture = await createFretboardNotesPractice(`E2E overrides ${Date.now()}`, {
      noteCount: 30,
    })
  })

  test.afterEach(async () => {
    await teardownFretboardNotesPractice(fixture)
  })

  async function choose(page: Page, field: string, option: string): Promise<void> {
    await page.locator(`[data-field="${field}"] p-select`).first().click()
    await page.getByRole('option', { name: option }).click()
  }

  test('the exercise form removes a limit and keeps it on the next edit', async ({ page }) => {
    await page.goto(`/exercises/${fixture.exerciseId}/edit`)
    await expect(page.locator('[data-field="noteCount"]')).toContainText('Heredar (30)')

    await choose(page, 'noteCount', 'Sin límite')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page).toHaveURL(/\/exercises$/)
    expect((await getExercise(fixture.exerciseId)).payload).toMatchObject({
      overrides: { noteCount: null },
    })

    await page.goto(`/exercises/${fixture.exerciseId}/edit`)
    await expect(page.locator('[data-field="noteCount"]')).toContainText('Sin límite')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page).toHaveURL(/\/exercises$/)
    expect((await getExercise(fixture.exerciseId)).payload).toMatchObject({
      overrides: { noteCount: null },
    })
  })

  test('a number can be erased and typed again', async ({ page }) => {
    await page.goto(`/exercises/${fixture.exerciseId}/edit`)
    await choose(page, 'noteCount', 'Valor propio')
    const input = page.locator('[data-field="noteCount"] input')
    await expect(input).toHaveValue('30')

    await input.press('End')
    // At a human pace: the form repaints between one key and the next.
    await input.press('Backspace')
    await page.waitForTimeout(200)
    await input.press('Backspace')
    await page.waitForTimeout(500)
    await expect(input).toHaveValue('')
    await input.pressSequentially('45')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page).toHaveURL(/\/exercises$/)
    expect((await getExercise(fixture.exerciseId)).payload).toMatchObject({
      overrides: { noteCount: 45 },
    })
  })

  test('the variation form states its own timer', async ({ page }) => {
    const { name } = await getExercise(fixture.exerciseId)
    await page.goto('/exercises')
    await page.getByText(name, { exact: true }).click()
    await page.getByRole('button', { name: 'Nueva variación' }).click()
    await page.locator('#field-var-name').fill('Con pulso')
    await choose(page, 'timer', 'Valor propio')
    await page.locator('[data-field="timer"] p-select').nth(1).click()
    await page.getByRole('option', { name: 'Pulso automático' }).click()
    await page.getByRole('button', { name: 'Guardar' }).click()

    await expect
      .poll(async () => await getVariationPayloads(fixture.exerciseId))
      .toEqual([{ version: 1, overrides: { timer: { mode: 'beat_pulse', bpm: 80 } } }])
  })
})
