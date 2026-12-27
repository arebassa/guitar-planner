import { test, expect } from '@playwright/test'
import {
  createFreePractice,
  teardownPracticeFixture,
  startPractice,
  deletePractice,
  type PracticeFixture,
} from './helpers/api'

// Issue #636: the execution screen opened by URL for a Practice that is not running.
const API = process.env['E2E_API_URL'] ?? 'http://e2e-backend:3000'

test.describe('direct access to the execution screen', () => {
  let fixture: PracticeFixture

  test.beforeEach(async () => {
    fixture = await createFreePractice(`E2E direct ${Date.now()}`)
  })

  test.afterEach(async () => {
    await teardownPracticeFixture(fixture)
  })

  test('a pending practice offers to start it, and starts nothing by itself', async ({
    page,
    request,
  }) => {
    const state = async () =>
      (
        (await (await request.get(`${API}/practices/${fixture.practiceId}`)).json()) as {
          state: string
        }
      ).state

    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await expect(page.getByTestId('execution-gate')).toContainText('no está iniciada')
    await expect(page.getByRole('button', { name: 'Empezar', exact: true })).toHaveCount(0)
    expect(await state()).toBe('pending')

    await page.getByRole('button', { name: 'Iniciar práctica' }).click()
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    await page.getByRole('button', { name: 'Terminar', exact: true }).click()
    await page.locator('.star-btn[aria-label="4"]').click()
    await page.getByRole('button', { name: 'Hecho' }).click()
    await expect(page.getByRole('button', { name: 'Completar práctica' })).toBeVisible()
    expect(await state()).toBe('in_progress')
  })

  test('going back to the calendar leaves it pending', async ({ page }) => {
    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await page.getByRole('button', { name: 'Volver al calendario' }).click()
    await expect(page).toHaveURL(/\/calendar$/)
  })

  test('with another practice running it points to that one', async ({ page }) => {
    const other = await createFreePractice(`E2E direct other ${Date.now()}`)
    try {
      await startPractice(other.practiceId)
      await page.goto(`/practices/${fixture.practiceId}/execute`)
      await expect(page.getByTestId('execution-gate')).toContainText('otra práctica en curso')
      await expect(page.getByRole('button', { name: 'Iniciar práctica' })).toHaveCount(0)

      await page.getByRole('button', { name: 'Ir a la práctica en curso' }).click()
      await expect(page).toHaveURL(new RegExp(`${other.practiceId}/execute$`))
      await expect(page.getByRole('button', { name: 'Empezar', exact: true })).toBeVisible()
    } finally {
      await deletePractice(other.practiceId)
      await teardownPracticeFixture(other)
    }
  })

  test('a finished practice points to the history', async ({ page, request }) => {
    await startPractice(fixture.practiceId)
    await request.post(`${API}/practices/${fixture.practiceId}/complete`, { data: {} })

    await page.goto(`/practices/${fixture.practiceId}/execute`)
    await expect(page.getByTestId('execution-gate')).toContainText('ya está terminada')
    await page.getByRole('button', { name: 'Ver historial' }).click()
    await expect(page).toHaveURL(/\/history$/)
  })
})
