import { test, expect } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createExercise,
  archiveExercise,
  getPractice,
  createChordChangesQuickPracticeExercise,
  teardownChordChangesQuickPracticeExercise,
  createFretboardDrill,
} from './helpers/api'
import type { Page } from '@playwright/test'

const countdown = (page: Page) => page.locator('.exercise-shell__timer-value')

async function startQuickPractice(page: Page, exerciseName: string): Promise<void> {
  await page.goto('/practices/quick')
  const row = page.locator('app-row-card', { hasText: exerciseName })
  await row.getByRole('button', { name: 'Practicar ahora' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: '5 min', exact: true }).click()
  await dialog.getByRole('button', { name: 'Empezar' }).click()
  await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)
}

/** The countdown must have started, and then not move for a while. */
async function expectFrozenCountdown(page: Page): Promise<void> {
  const frozen = await countdown(page).innerText()
  await page.waitForTimeout(2_500)
  await expect(countdown(page)).toHaveText(frozen)
}

async function rateAndFinish(page: Page): Promise<void> {
  await page.locator('.star-btn[aria-label="5"]').click()
  await page.getByRole('button', { name: 'Hecho' }).click()
  await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })
}

test("the exercise's own pause also freezes the countdown", async ({ page }) => {
  const fixture = await createChordChangesQuickPracticeExercise(`E2E exercise pause ${Date.now()}`)
  try {
    await startQuickPractice(page, fixture.exerciseName)
    await expect(countdown(page)).not.toHaveText('05:00')

    await page.locator('.exercise-shell__actions button:has(span.pi-pause)').click()
    await expectFrozenCountdown(page)

    await page.locator('.exercise-shell__actions button:has(span.pi-play)').click()
    const frozen = await countdown(page).innerText()
    await expect(countdown(page)).not.toHaveText(frozen)

    await page.getByRole('button', { name: 'Terminar', exact: true }).click()
    await rateAndFinish(page)
  } finally {
    await teardownChordChangesQuickPracticeExercise(fixture)
  }
})

test("the countdown freezes on the exercise's results screen", async ({ page }) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E results category ${suffix}`)
  const exerciseName = `E2E results exercise ${suffix}`
  const drill = await createFretboardDrill(`E2E results drill ${suffix}`)
  const exercise = await createExercise({
    name: exerciseName,
    type: 'fretboard_notes',
    categoryIds: [category.id],
    payload: { version: 1, fretboardDrillId: drill.id },
  })

  try {
    await startQuickPractice(page, exerciseName)
    await expect(countdown(page)).not.toHaveText('05:00')

    const finish = page.getByRole('button', { name: 'Terminar', exact: true })
    await finish.click()
    await expect(page.locator('.results-card')).toBeVisible()
    await expectFrozenCountdown(page)

    await finish.click()
    await rateAndFinish(page)
  } finally {
    await archiveExercise(exercise.id)
    await archiveCategory(category.id)
  }
})

// Issue #544: an Execution records the active practice time, excluding pauses
// and the time spent on the rating form.
test('records the actual duration without the paused and rating time', async ({ page }) => {
  const suffix = Date.now()
  const category = await createCategory(`E2E actual duration category ${suffix}`)
  const exerciseName = `E2E actual duration exercise ${suffix}`
  const exercise = await createExercise({
    name: exerciseName,
    type: 'free',
    categoryIds: [category.id],
  })

  try {
    await page.goto('/practices/quick')
    const row = page.locator('app-row-card', { hasText: exerciseName })
    await row.getByRole('button', { name: 'Practicar ahora' }).click()

    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: '5 min', exact: true }).click()
    await dialog.getByRole('button', { name: 'Empezar' }).click()
    await expect(page).toHaveURL(/\/practices\/[^/]+\/execute$/)
    const practiceId = page.url().split('/').at(-2)!

    const finish = page.getByRole('button', { name: 'Terminar', exact: true })
    await expect(finish).toBeVisible()
    await page.waitForTimeout(2_000)
    await page.getByRole('button', { name: 'Pausar' }).click()
    await page.waitForTimeout(5_000)
    await page.getByRole('button', { name: 'Reanudar' }).click()
    await page.waitForTimeout(2_000)
    await finish.click()
    await page.waitForTimeout(3_000)
    await page.locator('.star-btn[aria-label="5"]').click()
    await page.getByRole('button', { name: 'Hecho' }).click()
    await expect(page).toHaveURL(/\/practices\/quick$/, { timeout: 10_000 })

    // 4s active; the 5s pause and 3s on the rating form would push it past 8.
    const practice = await getPractice(practiceId)
    const duration = practice.plannedExercises[0].execution!.durationSeconds
    expect(duration).toBeGreaterThanOrEqual(4)
    expect(duration).toBeLessThan(8)
  } finally {
    await archiveExercise(exercise.id)
    await archiveCategory(category.id)
  }
})
