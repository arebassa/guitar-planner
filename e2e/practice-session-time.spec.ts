import { test, expect, type APIRequestContext, type Page } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createExercise,
  archiveExercise,
  generatePractice,
} from './helpers/api'

// Whole session journeys from the functional audit (ADR-0084): #552, #614, #615, #616, #625.
const API = process.env['E2E_API_URL'] ?? 'http://e2e-backend:3000'
const NAMES = ['Pulso', 'Acentos', 'Diario']

interface Practice {
  id: string
  state: string
  effectivePracticeDuration: number
  manualPauseTime: number
}

async function session(
  request: APIRequestContext,
  template: Record<string, unknown>,
  run: (id: string) => Promise<void>,
) {
  const stamp = `E2E session ${Date.now()}`
  const category = await createCategory(stamp)
  const exercises = []
  for (const name of NAMES) {
    exercises.push(
      await createExercise({ name: `${name} ${stamp}`, type: 'free', categoryIds: [category.id] }),
    )
  }
  const created = await request.post(`${API}/templates`, {
    data: {
      name: stamp,
      preStartCountdownSeconds: 0,
      ...template,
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
    expect((await request.post(`${API}/practices/${id}/start`)).ok()).toBe(true)
    await run(id)
  } finally {
    await request.post(`${API}/practices/${id}/complete`, { data: {} })
    for (const exercise of exercises) await archiveExercise(exercise.id)
    await archiveCategory(category.id)
  }
}

const read = async (request: APIRequestContext, id: string) =>
  (await (await request.get(`${API}/practices/${id}`)).json()) as Practice

async function finishExercise(page: Page) {
  await page.getByRole('button', { name: 'Empezar', exact: true }).click()
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  await page.locator('.star-btn[aria-label="4"]').click()
  await page.getByRole('button', { name: 'Hecho' }).click()
}

test('no rest when the template turns it off', async ({ page, request }) => {
  await session(request, { restBetweenExercises: false }, async (id) => {
    await page.goto(`/practices/${id}/execute`)
    await finishExercise(page)

    await expect(
      page.locator('.exercise-shell__title, h2').filter({ hasText: 'Acentos' }).first(),
    ).toBeVisible()
    await expect(page.locator('.rest-card')).toHaveCount(0)
  })
})

test('the configured rest runs, names what comes next and freezes on pause', async ({
  page,
  request,
}) => {
  await session(request, { restBetweenExercises: true, restDurationSeconds: 90 }, async (id) => {
    await page.goto(`/practices/${id}/execute`)
    await finishExercise(page)

    const rest = page.locator('.rest-card')
    const left = page.locator('.rest-ring__number')
    await expect(rest).toContainText('A continuación: Acentos')
    await expect.poll(async () => Number(await left.innerText())).toBeGreaterThan(80)

    await page.getByRole('button', { name: 'Pausar' }).click()
    await expect(page.locator('.execution-content')).toHaveAttribute('inert', '')
    const frozen = await left.innerText()
    await page.waitForTimeout(2500)
    await expect(left).toHaveText(frozen)

    // Still resting, still paused and still frozen after a reload.
    await page.reload()
    await expect(page.getByRole('button', { name: 'Reanudar' })).toBeVisible()
    await expect.poll(async () => Number(await left.innerText())).toBeGreaterThan(80)

    await page.getByRole('button', { name: 'Reanudar' }).click()
    await page.getByRole('button', { name: 'Saltar descanso' }).click()
    await finishExercise(page)
    await expect(rest).toContainText('A continuación: Diario')
  })
})

test('a paused session starts nothing and a reload keeps the time measured', async ({
  page,
  request,
}) => {
  await session(request, { restBetweenExercises: false }, async (id) => {
    await page.goto(`/practices/${id}/execute`)
    const start = page.getByRole('button', { name: 'Empezar', exact: true })
    await page.getByRole('button', { name: 'Pausar' }).click()
    await expect(page.locator('.execution-content')).toHaveAttribute('inert', '')
    await page.getByRole('button', { name: 'Reanudar' }).click()

    await start.click()
    const counter = page.locator('.execution-header .timer')
    await expect(counter).not.toHaveText(/00:0[012]/, { timeout: 10_000 })
    await page.getByRole('button', { name: 'Pausar' }).click()
    const paused = await counter.innerText()

    await page.waitForTimeout(3000)
    await page.reload()
    await expect(page.getByTestId('recovery-notice')).toContainText('Se han recuperado 00:0')
    // The counter does not take in the time spent paused (at most the second in progress).
    const seconds = (text: string) => Number(text.slice(-2))
    expect(Math.abs(seconds(await counter.innerText()) - seconds(paused))).toBeLessThanOrEqual(1)

    await page.getByRole('button', { name: 'Reanudar' }).click()
    await start.click()
    await expect(page.getByTestId('recovery-notice')).toBeHidden()

    // Finishing while paused does not turn the pause into practice.
    await page.getByRole('button', { name: 'Pausar' }).click()
    await page.waitForTimeout(3000)
    await request.post(`${API}/practices/${id}/complete`, { data: {} })
    const done = await read(request, id)
    expect(done.manualPauseTime).toBeGreaterThanOrEqual(6)
    expect(done.effectivePracticeDuration).toBeLessThanOrEqual(10)
  })
})

// Issues #632, #633 and #634: what a reload brings back.
async function practiseThenReload(page: Page, id: string) {
  await page.goto(`/practices/${id}/execute`)
  await page.getByRole('button', { name: 'Empezar', exact: true }).click()
  await page.waitForTimeout(2500)
}

const remaining = (page: Page) => page.getByText(/^\s*0[01]:\d\d\s*$/).last()

const performed = async (request: APIRequestContext, id: string) => {
  const practice = (await (await request.get(`${API}/practices/${id}`)).json()) as {
    plannedExercises: { state: string; execution: { durationSeconds: number } | null }[]
  }
  return practice.plannedExercises.filter((pe) => pe.state === 'performed')
}

test('the wait between resuming and starting is not practice', async ({ page, request }) => {
  await session(request, { restBetweenExercises: false }, async (id) => {
    await practiseThenReload(page, id)
    await page.getByRole('button', { name: 'Pausar' }).click()
    await page.reload()
    await expect(page.getByTestId('recovery-notice')).toBeVisible()
    const left = await remaining(page).innerText()

    await page.getByRole('button', { name: 'Reanudar' }).click()
    await page.waitForTimeout(4000)
    await expect(remaining(page)).toHaveText(left)

    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    await page.getByRole('button', { name: 'Terminar', exact: true }).click()
    await page.locator('.star-btn[aria-label="4"]').click()
    await page.getByRole('button', { name: 'Hecho' }).click()
    await expect.poll(async () => (await performed(request, id)).length).toBe(1)
    expect((await performed(request, id))[0]!.execution!.durationSeconds).toBeLessThanOrEqual(4)
  })
})

test('starting from zero forgets the recovered time for good', async ({ page, request }) => {
  await session(request, { restBetweenExercises: false }, async (id) => {
    await practiseThenReload(page, id)
    await page.reload()
    await page.getByRole('button', { name: 'Empezar de cero' }).click()
    await page.waitForTimeout(1500)
    await expect(remaining(page)).toHaveText('01:00')

    await page.reload()
    await expect(page.getByRole('button', { name: 'Empezar', exact: true })).toBeVisible()
    await expect(page.getByTestId('recovery-notice')).toBeHidden()
    await expect(remaining(page)).toHaveText('01:00')

    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    await page.getByRole('button', { name: 'Terminar', exact: true }).click()
    await page.locator('.star-btn[aria-label="4"]').click()
    await page.getByRole('button', { name: 'Hecho' }).click()
    await expect.poll(async () => (await performed(request, id)).length).toBe(1)
    expect((await performed(request, id))[0]!.execution!.durationSeconds).toBeLessThanOrEqual(1)
  })
})

test('a reload on the rating form can still be saved', async ({ page, request }) => {
  await session(request, { restBetweenExercises: false }, async (id) => {
    await practiseThenReload(page, id)
    await page.getByRole('button', { name: 'Terminar', exact: true }).click()
    await expect(page.locator('.star-btn[aria-label="4"]')).toBeVisible()

    await page.reload()
    await expect(page.locator('.star-btn[aria-label="4"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Empezar', exact: true })).toHaveCount(0)
    await page.waitForTimeout(1500)
    await page.locator('.star-btn[aria-label="4"]').click()
    await page.locator('.ql-editor').fill('Guardada tras recargar')
    await page.getByRole('button', { name: 'Hecho' }).click()

    await expect.poll(async () => (await performed(request, id)).length).toBe(1)
    const seconds = (await performed(request, id))[0]!.execution!.durationSeconds
    expect(seconds).toBeGreaterThanOrEqual(2)
    expect(seconds).toBeLessThanOrEqual(3)
  })
})
