import { test, expect, type Page } from '@playwright/test'
import {
  archiveCategory,
  archiveExercise,
  createCategory,
  createExercise,
  createFretboardDrill,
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

// End conditions (#579): the prescribed time can end the exercise. A Quick
// Practice starts in progress, so its clock runs.
for (const { onTimeUp, ends } of [
  { onTimeUp: 'stop', ends: true },
  { onTimeUp: 'continue', ends: false },
]) {
  test(`endCondition time with onTimeUp ${onTimeUp}`, async ({ page }) => {
    const suffix = `${onTimeUp} ${Date.now()}`
    const drill = await createFretboardDrill(`E2E time up drill ${suffix}`)
    const category = await createCategory(`E2E time up category ${suffix}`)
    const name = `E2E time up exercise ${suffix}`
    const exercise = await createExercise({
      name,
      type: 'fretboard_notes',
      categoryIds: [category.id],
      payload: {
        version: 1,
        fretboardDrillId: drill.id,
        overrides: { endCondition: 'time', onTimeUp },
      },
    })
    try {
      await page.clock.install()
      await page.goto('/practices/quick')
      const row = page.locator('app-row-card', { hasText: name })
      await row.getByRole('button', { name: 'Practicar ahora' }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: '5 min', exact: true }).click()
      await dialog.getByRole('button', { name: 'Empezar' }).click()
      await expect(page.locator('.answer-btn').first()).toBeVisible()

      await page.clock.runFor('05:05')
      await expect(page.locator('.exercise-shell__timer-value')).toHaveText('00:00')

      await expect(page.locator('.results-card')).toHaveCount(ends ? 1 : 0)
      await expect(page.locator('.answer-btn')).toHaveCount(ends ? 0 : 3)

      // Finish and rate, so the practice closes and the teardown can archive.
      await page.clock.resume()
      const finish = page.getByRole('button', { name: 'Terminar', exact: true })
      if (!ends) await finish.click()
      await finish.click()
      await page.locator('.star-btn[aria-label="5"]').click()
      await page.getByRole('button', { name: 'Hecho' }).click()
      await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
    } finally {
      await archiveExercise(exercise.id)
      await archiveCategory(category.id)
    }
  })
}
