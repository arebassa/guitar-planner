import { test, expect } from '@playwright/test'
import { deleteStrummingPattern } from './helpers/api'

// Issue #549: the API now rejects strokes outside the grid, so the form must
// not send the ones left behind when the grid shrinks.
test('saves a pattern after removing a bar that had strokes', async ({ page }) => {
  const name = `E2E shrunk pattern ${Date.now()}`
  let createdId: string | undefined

  try {
    await page.goto('/library/strumming-patterns/new')
    await page.locator('#field-pattern-name').fill(name)
    const bars = page.locator('#field-bars input')
    await bars.fill('2')
    await bars.press('Tab')
    await expect(page.locator('.grid-cell')).toHaveCount(32)
    await page.locator('.grid-cell').first().click()
    await page.locator('.grid-cell').last().click()
    await bars.fill('1')
    await bars.press('Tab')
    await expect(page.locator('.grid-cell')).toHaveCount(16)

    const saved = page.waitForResponse(
      (r) => r.url().endsWith('/library/strumming-patterns') && r.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Guardar' }).click()
    const response = await saved
    expect(response.status()).toBe(201)
    const body = (await response.json()) as { id: string; pattern: unknown[] }
    createdId = body.id
    expect(body.pattern).toEqual([{ beat: 0, stroke: 'down' }])
  } finally {
    if (createdId) await deleteStrummingPattern(createdId)
  }
})
