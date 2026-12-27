import { test, expect } from '@playwright/test'
import {
  createFreePractice,
  archiveExercise,
  archiveCategory,
  archiveTemplate,
  deletePractice,
} from './helpers/api'

const API = process.env['E2E_API_URL'] ?? 'http://e2e-backend:3000'

// Issues #617 and #618
test('a template with nothing available explains itself and creates nothing', async ({
  page,
  request,
}) => {
  const name = `E2E empty generation ${Date.now()}`
  const fixture = await createFreePractice(name)
  try {
    await deletePractice(fixture.practiceId)
    await archiveExercise(fixture.exerciseId)

    const refused = await request.post(`${API}/templates/${fixture.templateId}/practices?count=1`)
    expect(refused.status()).toBe(422)

    await page.goto('/calendar')
    await page.getByText('Sin fecha').click()
    await page.getByTestId('unscheduled-template').click()
    await page.getByRole('option', { name: `${name} template` }).click()
    await page.getByRole('button', { name: 'Generar', exact: true }).last().click()

    await expect(page.locator('.p-toast')).toContainText('No se ha generado ninguna práctica')
  } finally {
    await archiveTemplate(fixture.templateId)
    await archiveCategory(fixture.categoryId)
  }
})
