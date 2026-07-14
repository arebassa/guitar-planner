import { test, expect } from '@playwright/test'
import {
  createStrummingPractice,
  createPracticeWithCriterion,
  teardownPracticeFixture,
} from './helpers/api'

test.describe('Maximized Execution Mode (issue #373)', () => {
  test('maximizing hides the session bar and session-progress panel, and the floating restore button appears; the footer stays reachable', async ({
    page,
  }) => {
    // Uses a maximizable type (strumming) — `free` no longer offers the
    // Maximizar toggle at all (issue #377), but this test is about the
    // general chrome-hiding behavior, not about `free` specifically.
    const fixture = await createStrummingPractice(`E2E maximize toggle ${Date.now()}`)
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)
      await expect(page.locator('.execution-header')).toBeVisible()
      await expect(page.locator('.bottom-panel')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Saltar' })).toBeVisible()

      await page.getByRole('button', { name: 'Maximizar' }).click()

      await expect(page.locator('.execution-header')).toHaveCount(0)
      await expect(page.locator('.bottom-panel')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Restaurar' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Saltar' })).toBeVisible()

      await page.getByRole('button', { name: 'Restaurar' }).click()

      await expect(page.locator('.execution-header')).toBeVisible()
      await expect(page.locator('.bottom-panel')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Restaurar' })).toHaveCount(0)
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })

  test('Escape exits maximized mode', async ({ page }) => {
    const fixture = await createStrummingPractice(`E2E maximize escape ${Date.now()}`)
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)
      await page.getByRole('button', { name: 'Maximizar' }).click()
      await expect(page.locator('.execution-header')).toHaveCount(0)

      await page.keyboard.press('Escape')

      await expect(page.locator('.execution-header')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Restaurar' })).toHaveCount(0)
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })

  test('shows an interactive compact repetitions counter widget when maximized', async ({
    page,
  }) => {
    const fixture = await createPracticeWithCriterion(`E2E maximize counter ${Date.now()}`, {
      version: 1,
      type: 'repetitions',
      count: 5,
    })
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)
      await page.getByRole('button', { name: 'Maximizar' }).click()

      const widgets = page.locator('.exercise-shell__mini-widgets')
      await expect(widgets).toBeVisible()
      const ringValue = widgets.locator('.criterion-ring__value')
      await expect(ringValue).toHaveText('0')

      await widgets.getByRole('button', { name: 'Incrementar' }).click()

      await expect(ringValue).toHaveText('1')
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })

  test('does not show a mini widget for a non-interactive (free) criterion when maximized', async ({
    page,
  }) => {
    const fixture = await createPracticeWithCriterion(`E2E maximize free crit ${Date.now()}`, {
      version: 1,
      type: 'free',
      content: 'Play slowly and stay relaxed.',
    })
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)
      // Not maximized: the free criterion's text is visible.
      await expect(page.getByText('Play slowly and stay relaxed.')).toBeVisible()

      await page.getByRole('button', { name: 'Maximizar' }).click()

      await expect(page.getByText('Play slowly and stay relaxed.')).toHaveCount(0)
      const widgets = page.locator('.exercise-shell__mini-widgets')
      await expect(widgets).toBeVisible()
      await expect(widgets.locator('.criterion-ring__value')).toHaveCount(0)
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })

  // "Resets automatically once the current exercise advances" is covered at
  // the unit level only (practice-execution-page.component.spec.ts) — not
  // here. Verifying it in a real browser requires starting a practice via
  // the API, and this app only allows one active practice system-wide
  // (StartPractice.findActive()); doing that against this shared dev stack
  // risks colliding with the developer's own real, concurrent practice
  // session (confirmed to happen in practice while writing this suite).
})
