import { test, expect } from '@playwright/test'
import {
  createFretboardNotesPractice,
  archiveExercise,
  archiveCategory,
  openExecution,
} from './helpers/api'

const API = process.env['E2E_API_URL'] ?? 'http://e2e-backend:3000'

test.describe('fretboard answers', () => {
  let practiceId = ''
  let fixture: Awaited<ReturnType<typeof createFretboardNotesPractice>> | null = null

  // A Quick Practice is already started, as the app leaves one before executing it. It stays
  // as history, which is permanent; what it was built from is archived.
  test.afterEach(async ({ request }) => {
    if (!fixture) return
    await request.post(`${API}/practices/${practiceId}/complete`, { data: {} })
    await archiveExercise(fixture.exerciseId)
    await archiveCategory(fixture.categoryId)
    fixture = null
  })

  test('records each question as it is answered, skipped or left open', async ({
    page,
    request,
  }) => {
    const created = await createFretboardNotesPractice(`E2E answers ${Date.now()}`, {
      strings: [1],
      fretFrom: 1,
      fretTo: 3,
      allowedNotes: ['F', 'F#', 'G'],
      noteCount: 10,
      onWrongAnswer: 'auto_advance',
    })
    fixture = created
    // The template practice the fixture generated is not needed, and would block archiving.
    await request.delete(`${API}/practices/${created.practiceId}`)
    const quick = await request.post(`${API}/practices/quick`, {
      data: {
        exerciseId: created.exerciseId,
        plannedDurationMode: 'indefinite',
        plannedDurationSeconds: 0,
      },
    })
    practiceId = ((await quick.json()) as { id: string }).id

    // A Quick Practice starts its only exercise by itself.
    await openExecution(page, practiceId)

    const answers = page.locator('.answer-btn')
    await answers.first().waitFor()
    await answers.first().click()
    await page.getByTestId('skip-question').click()

    const read = async () => {
      const res = await request.get(`${API}/answers?practiceId=${practiceId}`)
      return (await res.json()).items as Record<string, unknown>[]
    }
    await expect.poll(async () => (await read()).length).toBe(2)
    const [first, second] = await read()
    expect(first).toMatchObject({ questionNumber: 1, string: 1, mode: 'recognition' })
    expect(['correct', 'wrong']).toContain(first!['outcome'])
    expect(first!['responseTimeMs']).toBeGreaterThanOrEqual(0)
    expect(second).toMatchObject({ outcome: 'skipped', answerNote: null, responseTimeMs: null })
  })
})
