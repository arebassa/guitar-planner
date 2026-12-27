import { test, expect } from '@playwright/test'
import { createFreePractice, archiveExercise, archiveCategory } from './helpers/api'

const API = process.env['E2E_API_URL'] ?? 'http://e2e-backend:3000'

// Issues #619 and #620: the journey as the student makes it, then read back.
test('the history shows what was written and how long it really took', async ({
  page,
  request,
}) => {
  const fixture = await createFreePractice(`E2E journal ${Date.now()}`)
  try {
    expect((await request.post(`${API}/practices/${fixture.practiceId}/start`)).ok()).toBe(true)
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    await page.getByRole('button', { name: 'Terminar', exact: true }).click()
    await page.locator('.star-btn[aria-label="4"]').click()
    await page.locator('.ql-editor').fill('La cejilla todavía zumba')
    await page.getByRole('button', { name: 'Hecho' }).click()
    await page.getByRole('button', { name: 'Completar práctica' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('.ql-editor').fill('Buena sesión, repetir mañana')
    await dialog.locator('.p-dialog-footer button').last().click()

    await expect(page).toHaveURL(/\/practices$|\/calendar$/)
    await page.goto('/history')
    // Serial suite: the newest completed Practice is this one.
    await page.locator('tbody tr').first().click()
    await expect(page.getByTestId('session-notes')).toContainText('Buena sesión, repetir mañana')
    await expect(page.getByTestId('exercise-notes')).toContainText('La cejilla todavía zumba')
    await expect(page.getByTestId('exercise-durations')).toContainText(/Previsto:\s+5:00/)
    await expect(page.getByTestId('exercise-durations')).toContainText(/Real:\s+0:0\d/)

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByTestId('session-notes')).toBeVisible()
  } finally {
    await request.post(`${API}/practices/${fixture.practiceId}/complete`, { data: {} })
    await archiveExercise(fixture.exerciseId)
    await archiveCategory(fixture.categoryId)
  }
})
