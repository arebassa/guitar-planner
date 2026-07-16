import { test, expect } from '@playwright/test'

// Real API calls, matching the helpers/api.ts convention, to clean up
// whatever the form creates through the UI (never depends on pre-existing rows).
const API_URL = process.env['API_URL'] ?? 'http://backend:3000'

async function deleteSpiderwalkDrillByName(name: string): Promise<void> {
  const res = await fetch(`${API_URL}/library/spiderwalk-drills?q=${encodeURIComponent(name)}`)
  const drills = (await res.json()) as { id: string; name: string }[]
  for (const drill of drills.filter((d) => d.name === name)) {
    await fetch(`${API_URL}/library/spiderwalk-drills/${drill.id}`, { method: 'DELETE' })
  }
}

test.describe('Spiderwalk drill form (issue #388, ADR-0050)', () => {
  test('the live AlphaTab preview renders as steps are added, with no empty-drill crash', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')

    // Regression check: the #previewContainer div used to only exist in the
    // DOM once steps().length > 0, but AlphaTab was initialized against it
    // unconditionally on ngOnInit — crashing on every single "new drill" page
    // load (an empty drill always starts at 0 steps) and permanently wedging
    // previewError() to true, since the div could then never reappear.
    await expect(page.locator('.preview-container')).toBeAttached()
    await expect(page.getByText('Añade steps para ver el preview')).toBeVisible()

    await page.getByRole('button', { name: 'Añadir step' }).click()

    await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('Error al renderizar el preview')).toHaveCount(0)
  })

  test('does not offer a duplicate-step action, only remove', async ({ page }) => {
    await page.goto('/library/spiderwalk-drills/new')

    await page.getByRole('button', { name: 'Añadir step' }).click()

    await expect(page.getByRole('button', { name: 'Duplicar step' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Eliminar step' })).toHaveCount(1)
  })

  test('finger and string number inputs are narrower than the fret input', async ({ page }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    const row = page.locator('.step-row').first()
    const fingerWidth = (await row.locator('p-inputnumber').nth(0).boundingBox())!.width
    const fretWidth = (await row.locator('p-inputnumber').nth(1).boundingBox())!.width
    const stringWidth = (await row.locator('p-inputnumber').nth(2).boundingBox())!.width

    expect(fingerWidth).toBeLessThan(fretWidth)
    expect(stringWidth).toBeLessThan(fretWidth)
  })

  test('lays out steps in a responsive grid: 3 columns on wide desktop, 1 on narrow screens', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1400, height: 1000 })
    await page.goto('/library/spiderwalk-drills/new')
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }

    const rows = page.locator('.step-row')
    const box1 = (await rows.nth(0).boundingBox())!
    const box2 = (await rows.nth(1).boundingBox())!
    const box3 = (await rows.nth(2).boundingBox())!
    // Same grid row (same y), side by side (increasing x) — 3 columns, and
    // none of them overflow past the next one's start (the min-width: auto
    // default on grid items used to make each row wider than its column,
    // overlapping the next one instead of fitting neatly beside it).
    expect(Math.abs(box1.y - box2.y)).toBeLessThan(2)
    expect(Math.abs(box2.y - box3.y)).toBeLessThan(2)
    expect(box2.x).toBeGreaterThanOrEqual(box1.x + box1.width)
    expect(box3.x).toBeGreaterThanOrEqual(box2.x + box2.width)

    await page.setViewportSize({ width: 480, height: 1000 })
    await page.waitForTimeout(200)
    const narrowBox1 = (await rows.nth(0).boundingBox())!
    const narrowBox2 = (await rows.nth(1).boundingBox())!
    // Stacked — same x, different y — collapses to 1 column on narrow screens.
    expect(Math.abs(narrowBox1.x - narrowBox2.x)).toBeLessThan(2)
    expect(narrowBox2.y).toBeGreaterThan(narrowBox1.y)
  })

  test('each step shows its number fields and the technique select on separate lines', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')
    await page.getByRole('button', { name: 'Añadir step' }).click()

    const row = page.locator('.step-row').first()
    const fretBox = (await row.locator('p-inputnumber').nth(1).boundingBox())!
    const techniqueBox = (await row.locator('p-select').boundingBox())!

    expect(techniqueBox.y).toBeGreaterThan(fretBox.y + fretBox.height)
  })

  test('splits a pattern longer than 4 steps into multiple 4/4 bars in the preview', async ({
    page,
  }) => {
    await page.goto('/library/spiderwalk-drills/new')

    for (let i = 0; i < 9; i++) {
      await page.getByRole('button', { name: 'Añadir step' }).click()
    }
    await expect(page.locator('.preview-container svg').first()).toBeVisible({ timeout: 10_000 })

    // AlphaTab renders each bar's number in red (#C80000) — 9 steps at 4
    // quarter-note beats/bar (4/4 time signature) must produce exactly 3
    // bars, not one single bar holding all 9 notes.
    const barNumbers = page.locator('.preview-container svg text[fill="#C80000"]')
    await expect(barNumbers).toHaveCount(3)
    await expect(barNumbers).toHaveText(['1  ', '2  ', '3  '])
  })

  test('creating a drill through the real form saves it and lands back on the list', async ({
    page,
  }) => {
    const name = `E2E spiderwalk drill ${Date.now()}`
    try {
      await page.goto('/library/spiderwalk-drills/new')

      await page.locator('#drill-name').fill(name)
      await page.getByRole('button', { name: 'Añadir step' }).click()
      await expect(page.locator('.preview-container svg').first()).toBeVisible({
        timeout: 10_000,
      })

      await page.getByRole('button', { name: 'Guardar' }).click()

      await expect(page).toHaveURL(/\/library\/spiderwalk-drills$/)
      await expect(page.getByText(name)).toBeVisible()
    } finally {
      await deleteSpiderwalkDrillByName(name)
    }
  })
})
