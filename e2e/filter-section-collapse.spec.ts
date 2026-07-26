import { test, expect } from '@playwright/test'

// Every sidebar filter section is now collapsible via the shared
// app-filter-section component (issue #435, ADR-0058) — collapsing hides its
// projected content and persists per-page across reloads, replacing the
// exercises-only implementation this component now supersedes.
test('collapsing a filter section hides its content and persists across a reload', async ({
  page,
}) => {
  await page.goto('/exercises')

  const section = page.locator('app-filter-section').filter({ hasText: 'Dificultad' })
  const header = section.locator('.filter-section-header')

  await expect(header).toHaveAttribute('aria-expanded', 'true')
  await expect(section.locator('.filter-chip').first()).toBeVisible()

  await header.click()

  await expect(header).toHaveAttribute('aria-expanded', 'false')
  await expect(section.locator('.filter-chip')).toHaveCount(0)

  await page.reload()

  const reloadedSection = page.locator('app-filter-section').filter({ hasText: 'Dificultad' })
  const reloadedHeader = reloadedSection.locator('.filter-section-header')
  await expect(reloadedHeader).toHaveAttribute('aria-expanded', 'false')
  await expect(reloadedSection.locator('.filter-chip')).toHaveCount(0)

  await reloadedHeader.click()
  await expect(reloadedHeader).toHaveAttribute('aria-expanded', 'true')
  await expect(reloadedSection.locator('.filter-chip').first()).toBeVisible()
})

test('collapsing one section does not collapse another', async ({ page }) => {
  await page.goto('/exercises')

  const difficultySection = page.locator('app-filter-section').filter({ hasText: 'Dificultad' })
  const typeSection = page.locator('app-filter-section').filter({ hasText: 'Tipo' })

  await difficultySection.locator('.filter-section-header').click()

  await expect(difficultySection.locator('.filter-section-header')).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  await expect(typeSection.locator('.filter-section-header')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
})

test('a different page keeps its own independent collapsed state', async ({ page }) => {
  await page.goto('/exercises')
  await page
    .locator('app-filter-section')
    .filter({ hasText: 'Dificultad' })
    .locator('.filter-section-header')
    .click()

  await page.goto('/library/chords')

  const chordsDifficultySection = page
    .locator('app-filter-section')
    .filter({ hasText: 'Dificultad' })
  await expect(chordsDifficultySection.locator('.filter-section-header')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
})
