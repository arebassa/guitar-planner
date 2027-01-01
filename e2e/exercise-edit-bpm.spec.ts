import { test, expect, type Page } from '@playwright/test'
import { createCategory, archiveCategory, createExercise, deleteExercise } from './helpers/api'

// The edit form loads the exercise after it first renders (#663).
const API = process.env['API_URL'] ?? 'http://e2e-backend:3000'

async function json<T>(path: string): Promise<T> {
  return (await (await fetch(`${API}${path}`)).json()) as T
}

const bpmField = (page: Page) => page.locator('#field-bpm')

async function save(page: Page) {
  await page.getByRole('button', { name: 'Guardar', exact: true }).first().click()
  await page.waitForURL('**/exercises')
}

for (const type of ['free', 'chord_progression']) {
  test(`shows, edits and keeps the saved BPM of a ${type} exercise`, async ({ page }) => {
    const stamp = Date.now()
    const category = await createCategory(`E2E bpm ${stamp}`)
    let exerciseId: string | undefined
    try {
      const patterns = await json<{ id: string }[]>('/library/strumming-patterns')
      const exercise = await createExercise({
        name: `E2E bpm ${type} ${stamp}`,
        type,
        categoryIds: [category.id],
        bpm: 85,
        instructions: '<p>Muñeca relajada</p>',
        payload:
          type === 'free'
            ? {}
            : {
                version: 1,
                mode: 'major',
                degrees: [{ degree: 1, quality: 'major' }],
                strummingPatternRef: patterns[0]!.id,
                generationMode: 'fixed',
                randomConstraints: null,
              },
      })
      exerciseId = exercise.id
      for (const bpm of [null, 80]) {
        const created = await fetch(`${API}/exercises/${exercise.id}/variations`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: `at ${bpm ?? 'inherited'}`, bpm, payload: { version: 1 } }),
        })
        expect(created.status).toBe(201)
      }
      const tempos = async () =>
        (await json<{ name: string; bpm: number | null }[]>(`/exercises/${exercise.id}/variations`))
          .map((v) => `${v.name}: ${v.bpm}`)
          .sort()

      await page.goto(`/exercises/${exercise.id}/edit`)
      await expect(bpmField(page)).toHaveValue('85 bpm')
      await expect(page.locator('.ql-editor', { hasText: 'Muñeca relajada' })).toBeVisible()

      await bpmField(page).fill('72')
      await bpmField(page).blur()
      await save(page)
      expect((await json<{ bpm: number }>(`/exercises/${exercise.id}`)).bpm).toBe(72)

      await page.goto(`/exercises/${exercise.id}/edit`)
      await expect(bpmField(page)).toHaveValue('72 bpm')
      expect(await tempos()).toEqual(['at 80: 80', 'at inherited: null'])
    } finally {
      if (exerciseId) await deleteExercise(exerciseId)
      await archiveCategory(category.id)
    }
  })
}

test('leaves the field empty when the exercise has no BPM', async ({ page }) => {
  const stamp = Date.now()
  const category = await createCategory(`E2E no bpm ${stamp}`)
  let exerciseId: string | undefined
  try {
    const exercise = await createExercise({
      name: `E2E no bpm ${stamp}`,
      type: 'free',
      categoryIds: [category.id],
      payload: {},
    })
    exerciseId = exercise.id

    await page.goto(`/exercises/${exercise.id}/edit`)
    await expect(page.locator('#field-name')).toHaveValue(`E2E no bpm ${stamp}`)
    await expect(bpmField(page)).toHaveValue('')
  } finally {
    if (exerciseId) await deleteExercise(exerciseId)
    await archiveCategory(category.id)
  }
})
