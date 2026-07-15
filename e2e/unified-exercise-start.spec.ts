import { test, expect } from '@playwright/test'
import {
  createFreePractice,
  createFreePracticeWithPreStartCountdown,
  teardownPracticeFixture,
} from './helpers/api'

test.describe('Unified Exercise Start (issue #386)', () => {
  test('Empezar gates Terminar/Pausar; Saltar stays available; Terminar appears once pressed', async ({
    page,
  }) => {
    const fixture = await createFreePractice(`E2E unified start ${Date.now()}`)
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)

      await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Terminar' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Saltar' })).toBeVisible()

      await page.getByRole('button', { name: 'Empezar' }).click()

      await expect(page.getByRole('button', { name: 'Empezar' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Saltar' })).toBeVisible()
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })

  test('Pre-Start Countdown shows a full-screen overlay after Empezar, then Terminar appears once it finishes', async ({
    page,
  }) => {
    const fixture = await createFreePracticeWithPreStartCountdown(
      `E2E pre-start countdown ${Date.now()}`,
      2,
    )
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)

      await page.getByRole('button', { name: 'Empezar' }).click()

      const overlay = page.locator('.start-countdown-overlay')
      await expect(overlay).toBeVisible()
      await expect(overlay.locator('.start-countdown-overlay__number')).toBeVisible()

      await expect(overlay).toHaveCount(0, { timeout: 5000 })
      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })

  test('tapping the Pre-Start Countdown overlay skips it immediately', async ({ page }) => {
    const fixture = await createFreePracticeWithPreStartCountdown(
      `E2E pre-start countdown skip ${Date.now()}`,
      10,
    )
    try {
      await page.goto(`/practices/${fixture.practiceId}/execute`)

      await page.getByRole('button', { name: 'Empezar' }).click()

      const overlay = page.locator('.start-countdown-overlay')
      await expect(overlay).toBeVisible()

      await overlay.click()

      await expect(overlay).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Terminar' })).toBeVisible()
    } finally {
      await teardownPracticeFixture(fixture)
    }
  })
})
