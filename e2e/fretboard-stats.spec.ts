import { test, expect } from '@playwright/test'
import { createFretboardNotesPractice, archiveExercise, archiveCategory } from './helpers/api'

const API = process.env['E2E_API_URL'] ?? 'http://e2e-backend:3000'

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

    await page.goto('/history/fretboard')
    const cell = page.locator('[data-position="6:11"]')
    // Other tests answer too, but none asks about this position.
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
