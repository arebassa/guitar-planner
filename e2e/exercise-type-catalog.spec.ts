import { test, expect } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createExercise,
  deleteExercise,
  createChord,
  deleteChord,
  createCagedFingering,
  createPinnedTemplate,
  deleteTemplate,
  generatePractice,
  deletePractice,
  getExerciseTypeExample,
  getExerciseTypes,
  getFirstLibraryId,
  getFirstScaleWithFingering,
  createLibraryDrill,
  deleteLibraryDrill,
} from './helpers/api'

// Issue #560 (ADR-0079): the published example of each type, with its library
// placeholders filled in, must produce an exercise that actually runs. Passing
// the payload validator alone does not prove that.
const DRILL_PATHS: Record<string, string> = {
  strumming_pattern: 'strumming-patterns',
  fretboard_drill: 'fretboard-drills',
  sweep_drill: 'sweep-drills',
  degrees_drill: 'degrees-drills',
  spiderwalk_drill: 'spiderwalk-drills',
  triad_shape_drill: 'triad-shape-drills',
  triad_drill: 'triad-drills',
}

const TYPES = [
  'free',
  'repertoire',
  'strumming',
  'chord_progression',
  'chord_changes',
  'scales',
  'sight_reading',
  'caged',
  'looper',
  'fretboard_notes',
  'fretboard_sweep',
  'degree_changes',
  'spiderwalk',
  'triad_shapes',
  'triad_changes',
]

test('covers every type the catalog says can be created', async () => {
  const creatable = (await getExerciseTypes()).filter((t) => t.creatable).map((t) => t.type)
  expect([...TYPES].sort()).toEqual(creatable.sort())
})

for (const type of TYPES) {
  test(`the ${type} example runs in the execution screen`, async ({ page }) => {
    const name = `E2E catalog ${type} ${Date.now()}`
    const chord = await createChord(`${name} chord`)
    await createCagedFingering(chord.id, 'C')
    await createCagedFingering(chord.id, 'A')
    const category = await createCategory(`${name} category`)
    let exerciseId: string | undefined
    let templateId: string | undefined
    let practiceId: string | undefined
    const drills: { path: string; id: string }[] = []

    try {
      let json = JSON.stringify(await getExerciseTypeExample(type))
      const scale = await getFirstScaleWithFingering()
      json = json
        .replaceAll('<id of a chord>', chord.id)
        .replaceAll('<id of a scale>', scale.scaleId)
        .replaceAll('<id of a scale_fingering>', scale.scaleFingerId)
      for (const [kind, path] of Object.entries(DRILL_PATHS)) {
        if (!json.includes(`<id of a ${kind}>`)) continue
        let id: string
        if (path === 'triad-shape-drills' || path === 'triad-drills') {
          id = await createLibraryDrill(path, `${name} drill`, scale.scaleId)
          drills.push({ path, id })
        } else {
          id = await getFirstLibraryId(path)
        }
        json = json.replaceAll(`<id of a ${kind}>`, id)
      }
      exerciseId = (
        await createExercise({
          name,
          type,
          categoryIds: [category.id],
          payload: JSON.parse(json),
        })
      ).id
      templateId = (await createPinnedTemplate(`${name} template`, exerciseId)).id
      practiceId = (await generatePractice(templateId)).id

      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(`/practices/${practiceId}/execute`)
      const component = page.locator(`app-${type.replaceAll('_', '-')}-execution`)
      await page.getByRole('button', { name: 'Empezar' }).first().click()
      // A free exercise has no content of its own to show.
      if (type === 'free') await expect(component).toBeAttached()
      else await expect(component).toBeVisible()
      await page.waitForLoadState('networkidle')
      await expect(component.locator('.p-message-error')).toHaveCount(0)
      expect(errors).toEqual([])
    } finally {
      if (practiceId) await deletePractice(practiceId)
      if (templateId) await deleteTemplate(templateId)
      if (exerciseId) await deleteExercise(exerciseId)
      for (const drill of drills) await deleteLibraryDrill(drill.path, drill.id)
      await deleteChord(chord.id)
      await archiveCategory(category.id)
    }
  })
}
