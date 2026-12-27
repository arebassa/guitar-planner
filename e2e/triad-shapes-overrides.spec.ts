import { test, expect } from '@playwright/test'
import {
  createTriadShapesPractice,
  deletePractice,
  generatePractice,
  getExercise,
  getPractice,
  teardownTriadShapesPractice,
} from './helpers/api'

// ADR-0080 (#581): overrides for a drill type that used to read the library live.
test('an override set in the form reaches the next practice, not the earlier one', async ({
  page,
}) => {
  const fixture = await createTriadShapesPractice(`E2E shapes overrides ${Date.now()}`)
  let practiceId: string | null = null
  try {
    await page.goto(`/exercises/${fixture.exerciseId}/edit`)
    const field = page.locator('[data-field="sequenceLength"]')
    await expect(field).toContainText('Heredar (8)')
    await field.locator('p-select').click()
    await page.getByRole('option', { name: 'Valor propio' }).click()
    // Erase the inherited value and type another one, as a user would.
    await field.locator('input').press('End')
    await field.locator('input').press('Backspace')
    await field.locator('input').pressSequentially('12')
    await field.locator('input').press('Tab')
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page).toHaveURL(/\/exercises$/)
    expect((await getExercise(fixture.exerciseId)).payload).toMatchObject({
      overrides: { sequenceLength: 12 },
    })

    practiceId = (await generatePractice(fixture.templateId)).id
    const snapshot = async (id: string) =>
      (await getPractice(id)).plannedExercises[0].snapshotPayload
    expect(await snapshot(practiceId)).toMatchObject({ config: { sequenceLength: 12 } })
    expect(await snapshot(fixture.practiceId)).toMatchObject({ config: { sequenceLength: 8 } })
  } finally {
    if (practiceId) await deletePractice(practiceId)
    await teardownTriadShapesPractice(fixture)
  }
})
