import { test, expect, type Page } from '@playwright/test'
import {
  createFretboardNotesPractice,
  getExercise,
  getVariationPayloads,
  teardownFretboardNotesPractice,
  type FretboardDrillFixture,
} from './helpers/api'

// ADR-0081: choosing where to practise on the neck.
test.describe('Fretboard zone editor', () => {
  let fixture: FretboardDrillFixture

  test.beforeEach(async () => {
    fixture = await createFretboardNotesPractice(`E2E zone editor ${Date.now()}`)
  })

  test.afterEach(async () => {
    await teardownFretboardNotesPractice(fixture)
  })

  async function choose(page: Page, testId: string, option: string): Promise<void> {
    await page.getByTestId(testId).locator('p-select').first().click()
    await page.getByRole('option', { name: option, exact: true }).click()
  }

  const total = (page: Page) => page.getByTestId('zone-total')
  const cell = (page: Page, position: string) => page.locator(`[data-position="${position}"]`)

  test('builds a custom zone with mouse and keyboard and saves it on the exercise', async ({
    page,
  }) => {
    await page.goto(`/exercises/${fixture.exerciseId}/edit`)
    await choose(page, 'zone-source', 'Personalizada')
    await page.getByTestId('picker-clear').click()
    await expect(page.getByTestId('zone-error')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled()

    // A dragged area, then one more position from the keyboard.
    await cell(page, '4:7').hover()
    await page.mouse.down()
    await cell(page, '3:8').hover()
    await page.mouse.up()
    await expect(cell(page, '3:7')).toHaveAttribute('aria-pressed', 'true')
    await cell(page, '3:8').focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Space')
    await choose(page, 'note-filter', 'Todas')
    await expect(total(page)).toContainText('5 posiciones')

    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page).toHaveURL(/\/exercises$/)
    expect((await getExercise(fixture.exerciseId)).payload).toMatchObject({
      overrides: {
        noteFilter: { kind: 'all' },
        zone: {
          include: [
            { strings: [3], frets: [{ from: 7, to: 9 }] },
            { strings: [4], frets: [{ from: 7, to: 8 }] },
          ],
        },
      },
    })
  })

  test('a variation takes a zone preset and a note filter', async ({ page }) => {
    const { name } = await getExercise(fixture.exerciseId)
    await page.goto('/exercises')
    await page.getByText(name, { exact: true }).click()
    await page.getByRole('button', { name: 'Nueva variación' }).click()
    await page.locator('#field-var-name').fill('Cuerda 6 naturales')
    await choose(page, 'zone-source', 'Cuerda 6')
    await choose(page, 'note-filter', 'Naturales')
    // E F G A B C D E on frets 0 to 12.
    await expect(total(page)).toContainText('8 posiciones')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()

    await expect
      .poll(async () => (await getVariationPayloads(fixture.exerciseId))[0])
      .toMatchObject({
        overrides: { zonePresetId: 'zone-string-6', noteFilter: { kind: 'natural' } },
      })
  })

  test('saves the chosen positions as a preset and uses it', async ({ page }) => {
    const name = `E2E preset ${Date.now()}`
    await page.goto(`/exercises/${fixture.exerciseId}/edit`)
    await choose(page, 'zone-source', 'Personalizada')
    await page.getByTestId('preset-name').fill(name)
    await page.getByRole('button', { name: 'Crear preset de zona' }).click()

    await expect(page.getByTestId('zone-source')).toContainText(name)
    await expect(page.getByTestId('zone-total')).toBeVisible()
  })
})
