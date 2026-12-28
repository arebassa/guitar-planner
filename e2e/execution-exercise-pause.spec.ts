import { test, expect, type Page } from '@playwright/test'
import {
  createCagedPractice,
  teardownCagedPractice,
  createTriadChangesPractice,
  teardownTriadChangesPractice,
  createTriadShapesPractice,
  teardownTriadShapesPractice,
  createCategory,
  archiveCategory,
  createExercise,
  deleteExercise,
  createPinnedTemplate,
  deleteTemplate,
  generatePractice,
  deletePractice,
  getFirstScaleWithFingering,
  openExecution,
} from './helpers/api'

// Issues #658 and #639: nothing advances by hand while any pause is on.
const API = process.env['E2E_API_URL'] ?? 'http://e2e-backend:3000'

/** Starts, pauses the exercise with its own button and tries to move on. */
async function staysWhilePaused(
  page: Page,
  practiceId: string,
  position: () => Promise<string>,
  next = 'Siguiente',
) {
  await openExecution(page, practiceId)
  await page.getByRole('button', { name: 'Empezar', exact: true }).click()
  const first = await position()
  const ownPause = page.locator('.exercise-shell__actions .pi-pause')
  await ownPause.click()

  await page.keyboard.press('n')
  await expect(page.getByRole('button', { name: next })).toBeDisabled()
  expect(await position()).toBe(first)

  await page.locator('.exercise-shell__actions .pi-play').click()
  await page.keyboard.press('n')
  await expect.poll(position).not.toBe(first)
}

const activeShape = (page: Page) => () => page.locator('.shape-chip.active').innerText()
const counter = (page: Page, selector: string) => () => page.locator(selector).innerText()

test('CAGED stays while the exercise is paused', async ({ page }) => {
  const fixture = await createCagedPractice(`E2E own pause caged ${Date.now()}`)
  try {
    await staysWhilePaused(page, fixture.practiceId, activeShape(page))
  } finally {
    await teardownCagedPractice(fixture)
  }
})

test('the triad progression stays while the exercise is paused', async ({ page }) => {
  const fixture = await createTriadChangesPractice(`E2E own pause changes ${Date.now()}`)
  try {
    await staysWhilePaused(page, fixture.practiceId, counter(page, '.draw-counter'))
  } finally {
    await teardownTriadChangesPractice(fixture)
  }
})

test('the triad shapes stay while the exercise is paused', async ({ page }) => {
  const fixture = await createTriadShapesPractice(`E2E own pause shapes ${Date.now()}`)
  try {
    await staysWhilePaused(page, fixture.practiceId, counter(page, '.draw-counter'))
  } finally {
    await teardownTriadShapesPractice(fixture)
  }
})

for (const type of ['fretboard_sweep', 'degree_changes'] as const) {
  test(`${type} stays while the exercise is paused`, async ({ page, request }) => {
    const name = `E2E own pause ${type} ${Date.now()}`
    const sweep = type === 'fretboard_sweep'
    const path = sweep ? 'sweep-drills' : 'degrees-drills'
    const created = await request.post(`${API}/library/${path}`, {
      data: sweep
        ? {
            name,
            allowedNotes: ['C', 'D', 'E'],
            strings: [1, 2, 3],
            fretFrom: 0,
            fretTo: 12,
            timer: { mode: 'free' },
            noteCount: null,
          }
        : {
            name,
            scaleId: (await getFirstScaleWithFingering()).scaleId,
            selectedDegrees: [0, 1, 2],
            sequenceLength: 4,
            advanceMode: 'manual',
            beatsPerChord: 4,
          },
    })
    expect(created.ok()).toBe(true)
    const { id: drillId } = (await created.json()) as { id: string }
    const category = await createCategory(`${name} category`)
    const exercise = await createExercise({
      name,
      type,
      categoryIds: [category.id],
      payload: { version: 1, [sweep ? 'sweepDrillId' : 'degreesDrillId']: drillId },
    })
    const template = await createPinnedTemplate(`${name} template`, exercise.id)
    const practice = await generatePractice(template.id)
    try {
      await staysWhilePaused(
        page,
        practice.id,
        sweep
          ? counter(page, '.note-counter')
          : async () => (await page.locator('.chord-slot.active').getAttribute('data-index')) ?? '',
      )
    } finally {
      await deletePractice(practice.id)
      await deleteTemplate(template.id)
      await deleteExercise(exercise.id)
      await request.delete(`${API}/library/${path}/${drillId}`)
      await archiveCategory(category.id)
    }
  })
}

test('N does nothing while the session pause is still being saved', async ({ page }) => {
  const fixture = await createCagedPractice(`E2E slow pause ${Date.now()}`)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    await page.route('**/practices/*/pause', async (route) => {
      await held
      await route.continue()
    })
    const shapes = page.locator('.shape-chip')
    await expect(shapes.nth(0)).toHaveClass(/active/)

    await page.locator('.execution-header__actions').getByRole('button', { name: 'Pausar' }).click()
    await page.keyboard.press('n')
    await expect(page.locator('.paused-banner')).toBeVisible()
    await expect(shapes.nth(0)).toHaveClass(/active/)
  } finally {
    release()
    await teardownCagedPractice(fixture)
  }
})

// Issue #660: "Reanudar" pressed while a pause that will be rejected is on its way.
test('a rejected pause cancels the resume waiting for it', async ({ page }) => {
  const fixture = await createCagedPractice(`E2E rejected pause ${Date.now()}`)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  try {
    await openExecution(page, fixture.practiceId)
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    await page.route('**/practices/*/pause', async (route) => {
      await held
      await route.fulfill({ status: 503, json: { error: 'unavailable' } })
    })
    const resumes: string[] = []
    page.on('request', (r) => {
      if (r.url().endsWith('/resume')) resumes.push(r.url())
    })

    const header = page.locator('.execution-header__actions')
    await header.getByRole('button', { name: 'Pausar' }).click()
    await header.getByRole('button', { name: 'Reanudar' }).click()
    release()
    await expect(header.getByRole('button', { name: 'Pausar' })).toBeVisible()
    await page.waitForLoadState('networkidle')

    expect(resumes).toEqual([])
    await page.keyboard.press('n')
    await expect(page.locator('.shape-chip').nth(1)).toHaveClass(/active/)
  } finally {
    release()
    await teardownCagedPractice(fixture)
  }
})
