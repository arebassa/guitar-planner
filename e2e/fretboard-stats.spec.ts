import { test, expect, type Page } from '@playwright/test'
import { createFretboardNotesPractice, archiveExercise, archiveCategory } from './helpers/api'

const API = process.env['E2E_API_URL'] ?? 'http://e2e-backend:3000'

// The answers are permanent history, and other tests and earlier runs add their own.
async function onlyThisExercise(page: Page, exerciseId: string) {
  await page.route('**/answers/stats*', (route) => {
    const url = new URL(route.request().url())
    url.searchParams.set('exerciseId', exerciseId)
    return route.continue({ url: url.toString() })
  })
}

// ADR-0083. The answers live in a finished Practice, which is permanent history.
test('answers show on the neck and in the position detail', async ({ page, request }) => {
  const fixture = await createFretboardNotesPractice(`E2E stats ${Date.now()}`)
  let practiceId = ''
  try {
    await request.delete(`${API}/practices/${fixture.practiceId}`)
    const quick = await request.post(`${API}/practices/quick`, {
      data: {
        exerciseId: fixture.exerciseId,
        plannedDurationMode: 'indefinite',
        plannedDurationSeconds: 0,
      },
    })
    const practice = (await quick.json()) as { id: string; plannedExercises: { id: string }[] }
    practiceId = practice.id
    const answers = [1, 2].map((n) => ({
      id: `${practiceId.slice(0, 20)}-${n}`,
      mode: 'recognition',
      questionNumber: n,
      string: 6,
      fret: 11,
      expectedNote: 'D#',
      answerNote: 'D#',
      outcome: 'correct',
      responseTimeMs: 1500,
      limitMs: null,
    }))
    const saved = await request.post(
      `${API}/practices/${practiceId}/planned-exercises/${practice.plannedExercises[0]!.id}/answers`,
      { data: { answers } },
    )
    expect(saved.status()).toBe(204)

    // Earlier runs of this very test answered this position too (issue #644).
    await onlyThisExercise(page, fixture.exerciseId)
    await page.goto('/history/fretboard')
    const cell = page.locator('[data-position="6:11"]')
    await expect(cell).toHaveText('100%')
    await expect(cell).toHaveAttribute('data-heat', 'insufficient')
    await cell.click()
    await expect(page.getByTestId('position-detail')).toContainText('Cuerda 6, traste 11')
    await expect(page.getByTestId('position-detail')).toContainText('1.5s')

    await page.getByTestId('stats-metric').locator('p-select').click()
    await page.getByRole('option', { name: 'Cobertura (intentos)' }).click()
    await expect(cell).toHaveText('2')
  } finally {
    await request.post(`${API}/practices/${practiceId}/complete`, { data: {} })
    await archiveExercise(fixture.exerciseId)
    await archiveCategory(fixture.categoryId)
  }
})

// MASTIL-01 (issue #606): a locate_all answer keeps its frets in lists only.
test('the neck reaches a position found above fret 12', async ({ page, request }) => {
  const fixture = await createFretboardNotesPractice(`E2E high frets ${Date.now()}`)
  let practiceId = ''
  try {
    await request.delete(`${API}/practices/${fixture.practiceId}`)
    const quick = await request.post(`${API}/practices/quick`, {
      data: {
        exerciseId: fixture.exerciseId,
        plannedDurationMode: 'indefinite',
        plannedDurationSeconds: 0,
      },
    })
    const practice = (await quick.json()) as { id: string; plannedExercises: { id: string }[] }
    practiceId = practice.id
    const saved = await request.post(
      `${API}/practices/${practiceId}/planned-exercises/${practice.plannedExercises[0]!.id}/answers`,
      {
        data: {
          answers: [
            {
              id: `${practiceId.slice(0, 20)}-high`,
              mode: 'locate_all',
              questionNumber: 1,
              string: null,
              fret: null,
              expectedNote: 'G',
              answerNote: null,
              outcome: 'correct',
              positions: { hits: [{ string: 1, fret: 15 }], wrong: [], missed: [] },
              responseTimeMs: 1500,
              limitMs: null,
            },
          ],
        },
      },
    )
    expect(saved.status()).toBe(204)

    await onlyThisExercise(page, fixture.exerciseId)
    await page.goto('/history/fretboard')
    await expect(page.locator('[data-position="1:15"]')).toHaveText('100%')
  } finally {
    await request.post(`${API}/practices/${practiceId}/complete`, { data: {} })
    await archiveExercise(fixture.exerciseId)
    await archiveCategory(fixture.categoryId)
  }
})

// MASTIL-02 (issue #607): finding every target is not answering the question well.
test('whole questions are judged apart from positions', async ({ page, request }) => {
  const fixture = await createFretboardNotesPractice(`E2E questions ${Date.now()}`)
  let practiceId = ''
  try {
    await request.delete(`${API}/practices/${fixture.practiceId}`)
    const quick = await request.post(`${API}/practices/quick`, {
      data: {
        exerciseId: fixture.exerciseId,
        plannedDurationMode: 'indefinite',
        plannedDurationSeconds: 0,
      },
    })
    const practice = (await quick.json()) as { id: string; plannedExercises: { id: string }[] }
    practiceId = practice.id
    const answers = [1, 2, 3, 4, 5].map((n) => ({
      id: `${practiceId.slice(0, 20)}-q${n}`,
      mode: 'locate_all',
      questionNumber: n,
      string: null,
      fret: null,
      expectedNote: 'G',
      answerNote: null,
      outcome: 'wrong',
      positions: {
        hits: [
          { string: 3, fret: 0 },
          { string: 3, fret: 12 },
        ],
        wrong: [{ string: 3, fret: 2 }],
        missed: [],
      },
      responseTimeMs: 2000,
      limitMs: null,
    }))
    const saved = await request.post(
      `${API}/practices/${practiceId}/planned-exercises/${practice.plannedExercises[0]!.id}/answers`,
      { data: { answers } },
    )
    expect(saved.status()).toBe(204)

    await onlyThisExercise(page, fixture.exerciseId)
    await page.goto('/history/fretboard')

    await expect(page.getByTestId('figure-questions_correct')).toContainText('0 de 5')
    await expect(page.getByTestId('figure-targets_found')).toContainText('10 de 10')
    await expect(page.getByTestId('figure-wrong_picks')).toContainText('5')
    await expect(page.getByTestId('figure-attempts')).toContainText('10')

    const picked = page.locator('[data-position="3:2"]')
    await expect(picked).toHaveText('✗5')
    await expect(picked).toHaveAttribute('data-heat', 'false_only')
    await expect(page.locator('[data-position="3:4"]')).toHaveText('·')
    await picked.click()
    await expect(page.getByTestId('position-detail')).toContainText('Marcada por error')
  } finally {
    await request.post(`${API}/practices/${practiceId}/complete`, { data: {} })
    await archiveExercise(fixture.exerciseId)
    await archiveCategory(fixture.categoryId)
  }
})

// MASTIL-03 (issue #608)
test('the map fills a desktop panel and says it scrolls on a phone', async ({ page }) => {
  const table = page.getByRole('grid')
  const panel = page.locator('.neck')

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/history/fretboard')
  await expect(table).toBeVisible()
  const fill = async () => (await table.boundingBox())!.width / (await panel.boundingBox())!.width
  await expect.poll(fill).toBeGreaterThan(0.98)
  await expect(page.getByTestId('picker-more')).toBeHidden()

  await page.setViewportSize({ width: 390, height: 844 })
  const more = page.getByTestId('picker-more')
  await expect(more).toBeVisible()
  await panel.evaluate((el) => el.scrollTo({ left: el.scrollWidth }))
  await expect(more).toBeHidden()
  const label = page.locator('[data-string-head="6"]')
  await label.scrollIntoViewIfNeeded()
  await expect(label).toBeInViewport()
  expect((await label.boundingBox())!.x).toBeLessThan(100)
})
