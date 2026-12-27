import { test, expect, type Locator, type Page } from '@playwright/test'

const FORMS = [
  '/library/fretboard-drills/new',
  '/library/triad-drills/new',
  '/library/triad-shape-drills/new',
]

/** Inside the screen, and nothing to scroll sideways to reach it. */
async function within(page: Page, control: Locator) {
  await control.scrollIntoViewIfNeeded()
  const box = (await control.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
}

// Issue #621: opening the form directly, before the catalogue was loaded.
for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
]) {
  test(`no translation keys on a direct load at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/library/triad-drills/new')
    await expect(page.getByText('Traste final')).toBeVisible()
    await expect(page.locator('body')).not.toContainText(/(library|validation|common)\.[a-z_]+\./)
  })
}

// Issue #622
for (const width of [375, 390]) {
  test(`the fret range fits the library forms at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    for (const form of FORMS) {
      await page.goto(form)
      await expect(page.getByText('Traste final')).toBeVisible()
      const rows = page.locator('.form-row:has(.p-inputnumber)')
      expect(await rows.count()).toBeGreaterThanOrEqual(1)
      let checked = 0
      for (const row of await rows.all()) {
        const panel = (await row.boundingBox())!
        for (const button of await row.locator('.p-inputnumber button').all()) {
          const box = (await button.boundingBox())!
          expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 1)
          await within(page, button)
          checked++
        }
      }
      expect(checked).toBeGreaterThanOrEqual(4)
    }
  })
}

// Issue #623
for (const view of ['Mes', 'Semana']) {
  test(`the calendar controls stay on screen in the ${view} view`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/calendar')
    await page.locator('.view-toggle-btn', { hasText: view }).click()
    // Up to the longest month name of the year.
    for (let i = 0; i < 12; i++) {
      if ((await page.locator('.calendar-title').innerText()).match(/septiembre/i)) break
      await page.locator('.calendar-header .pi-chevron-right').click()
    }
    for (const control of await page.locator('.calendar-header button').all()) {
      await within(page, control)
    }
    const overflow = await page
      .locator('.tab-content')
      .evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
