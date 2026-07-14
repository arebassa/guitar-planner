import { test, expect } from '@playwright/test'
import {
  createFreePractice,
  createPracticeWithCriterion,
  createTwoExercisePractice,
  startPractice,
  completePractice,
  teardownPracticeFixture,
  teardownMultiPracticeFixture,
  type MultiPracticeFixture,
} from './helpers/api'

test.describe('Maximized Execution Mode (issue #373)', () => {
  test('maximizing hides the session bar and session-progress panel, and the floating restore button appears; the footer stays reachable', async ({
    page,
  }) => {
    const fixture = await createFreePractice(`E2E maximize toggle ${Date.now()}`)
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
    const fixture = await createFreePractice(`E2E maximize escape ${Date.now()}`)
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

  test('resets automatically once the current exercise advances', async ({ page }) => {
    let fixture: MultiPracticeFixture | undefined
    try {
      fixture = await createTwoExercisePractice(`E2E maximize reset ${Date.now()}`)
      await startPractice(fixture.practiceId)

      await page.goto(`/practices/${fixture.practiceId}/execute`)
      await page.getByRole('button', { name: 'Maximizar' }).click()
      await expect(page.locator('.execution-header')).toHaveCount(0)

      await page.getByRole('button', { name: 'Saltar' }).click()

      // A new exercise is now current — maximized must have reset on its own,
      // with no click on the restore button.
      await expect(page.locator('.execution-header')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Restaurar' })).toHaveCount(0)
    } finally {
      if (fixture) {
        await completePractice(fixture.practiceId)
        await teardownMultiPracticeFixture(fixture)
      }
    }
  })
})
