import { test, expect, type Page } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createCagedPractice,
  teardownCagedPractice,
  createCategory,
  archiveCategory,
  createExercise,
  deleteExercise,
  generatePractice,
  deletePractice,
  createPracticeWithCriterion,
  createGuitarProPractice,
  teardownPracticeFixture,
  openExecution,
} from './helpers/api'

// Pause, rest and shortcuts from the second functional audit: #638, #639, #640, #643, #651.
const API = process.env['E2E_API_URL'] ?? 'http://e2e-backend:3000'
const __dirname = path.dirname(fileURLToPath(import.meta.url))

// The header's own buttons: some exercises have a Pausar of their own.
const header = (page: Page) => page.locator('.execution-header__actions')
const pauseSession = (page: Page) => header(page).getByRole('button', { name: 'Pausar' }).click()
const resumeSession = (page: Page) => header(page).getByRole('button', { name: 'Reanudar' }).click()

test('S during a rest leaves the announced exercise alone (#638)', async ({ page, request }) => {
  const stamp = `E2E rest skip ${Date.now()}`
  const category = await createCategory(stamp)
  const exercises = []
  for (const name of ['Uno', 'Dos']) {
    exercises.push(
      await createExercise({ name: `${name} ${stamp}`, type: 'free', categoryIds: [category.id] }),
    )
  }
  const created = await request.post(`${API}/templates`, {
    data: {
      name: stamp,
      preStartCountdownSeconds: 0,
      restBetweenExercises: true,
      restDurationSeconds: 90,
      blocks: exercises.map((exercise, i) => ({
        mode: 'pinned',
        exerciseId: exercise.id,
        durationMode: 'fixed',
        durationSeconds: 60,
        minExercises: 1,
        maxExercises: 1,
        order: i + 1,
      })),
    },
  })
  const { id: templateId } = (await created.json()) as { id: string }
  const { id } = await generatePractice(templateId)
  try {
    await openExecution(page, id)
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    await page.getByRole('button', { name: 'Terminar', exact: true }).click()
    await page.locator('.star-btn[aria-label="4"]').click()
    await page.getByRole('button', { name: 'Hecho' }).click()
    await expect(page.locator('.rest-next')).toContainText(`Dos ${stamp}`)

    await page.keyboard.press('s')
    await page.getByRole('button', { name: /Saltar descanso/i }).click()

    await expect(page.locator('.exercise-shell__title')).toHaveText(`Dos ${stamp}`)
    const practice = (await (await request.get(`${API}/practices/${id}`)).json()) as {
      plannedExercises: { state: string }[]
    }
    expect(practice.plannedExercises.filter((p) => p.state === 'skipped')).toHaveLength(0)
  } finally {
    await deletePractice(id)
    for (const exercise of exercises) await deleteExercise(exercise.id)
    await archiveCategory(category.id)
  }
})

test('a paused session ignores N, and resuming keeps the exercise paused (#639, #651)', async ({
  page,
}) => {
  const fixture = await createCagedPractice(`E2E paused keys ${Date.now()}`)
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    const shapes = page.locator('.shape-chip')
    await expect(shapes.nth(0)).toHaveClass(/active/)
    const ownPause = page.locator('.exercise-shell__actions .pi-pause')
    const ownResume = page.locator('.exercise-shell__actions .pi-play')

    await ownPause.click()
    await pauseSession(page)
    await page.keyboard.press('n')
    await expect(shapes.nth(0)).toHaveClass(/active/)

    await resumeSession(page)
    await expect(ownResume).toBeVisible()
    await ownResume.click()
    await expect(ownPause).toBeVisible()

    await page.keyboard.press('n')
    await expect(shapes.nth(1)).toHaveClass(/active/)
  } finally {
    await teardownCagedPractice(fixture)
  }
})

test('typing the notes keeps every letter and the repetition count (#640)', async ({ page }) => {
  const fixture = await createPracticeWithCriterion(`E2E notes ${Date.now()}`, {
    version: 1,
    type: 'repetitions',
    count: 3,
  })
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    await page.getByRole('button', { name: 'Terminar', exact: true }).click()
    const editor = page.locator('.ql-editor')
    await editor.click()
    await editor.pressSequentially('tres horas sin parar')

    await expect(editor).toHaveText('tres horas sin parar')
    await expect(page.locator('app-criterion-progress-ring')).toContainText('0')
  } finally {
    await teardownPracticeFixture(fixture)
  }
})

test('pausing the session stops the Guitar Pro player (#643)', async ({ page }) => {
  const fixture = await createGuitarProPractice(
    `E2E gp pause ${Date.now()}`,
    path.join(__dirname, 'fixtures/12-bar-blues.gp'),
    '12-bar-blues.gp',
  )
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    const player = page.locator('.gp-controls')
    await player.getByRole('button', { name: /reproducir/i }).click({ timeout: 30_000 })
    await expect(player.locator('.pi-pause')).toBeVisible()

    await pauseSession(page)
    await expect(player.locator('.pi-play')).toBeVisible()
  } finally {
    await teardownPracticeFixture(fixture)
  }
})
