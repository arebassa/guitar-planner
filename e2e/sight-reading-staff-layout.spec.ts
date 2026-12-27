import { test, expect, type Page } from '@playwright/test'
import {
  createCategory,
  createExercise,
  createPinnedTemplate,
  generatePractice,
  getFirstScaleWithFingering,
  teardownPracticeFixture,
  type PracticeFixture,
  openExecution,
} from './helpers/api'

// Sight reading staff layout: every note must be drawn inside its own bar.
// The first bar of each line also holds clef and time signature, which used
// to push its last notes past the barline.
const cases = [
  { figure: 'quarter', notesPerBar: 4 },
  { figure: 'sixteenth', notesPerBar: 16 },
] as const

async function createPractice(figure: string): Promise<PracticeFixture> {
  const name = `E2E sight reading ${figure} ${Date.now()}`
  const { scaleId, scaleFingerId } = await getFirstScaleWithFingering()
  const category = await createCategory(`${name} category`)
  const exercise = await createExercise({
    name,
    type: 'sight_reading',
    categoryIds: [category.id],
    payload: {
      version: 1,
      scaleId,
      scaleFingerId,
      timeSignature: '4/4',
      barCount: 6,
      noteFigures: {
        half: false,
        quarter: figure === 'quarter',
        eighth: false,
        sixteenth: figure === 'sixteenth',
      },
      includeRests: false,
      melodicContour: 'stepwise',
      noteRanges: [{ from: 'C3', to: 'C7' }],
      showPreparationScreen: false,
    },
  })
  const template = await createPinnedTemplate(`${name} template`, exercise.id)
  const practice = await generatePractice(template.id)
  return {
    categoryId: category.id,
    exerciseId: exercise.id,
    templateId: template.id,
    practiceId: practice.id,
  }
}

/** Indexes of the notes drawn outside the bar they belong to. */
async function notesOutsideTheirBar(page: Page, notesPerBar: number): Promise<number[]> {
  return page.locator('.staff-container svg').evaluate((svg, perBar) => {
    const staves = [...svg.querySelectorAll('.vf-stave')].map((s) => s.getBoundingClientRect())
    return [...svg.querySelectorAll('[data-note-index]')].flatMap((note) => {
      const index = Number(note.getAttribute('data-note-index'))
      const bar = staves[Math.floor(index / perBar)]
      const head = (note.querySelector('.vf-notehead') ?? note).getBoundingClientRect()
      return head.left < bar.left || head.right > bar.right ? [index] : []
    })
  }, notesPerBar)
}

for (const { figure, notesPerBar } of cases) {
  test.describe(`sight reading staff, ${figure} notes`, () => {
    let fixture: PracticeFixture

    test.beforeEach(async () => {
      fixture = await createPractice(figure)
    })

    test.afterEach(async () => {
      await teardownPracticeFixture(fixture)
    })

    test('draws every note inside its own bar', async ({ page }) => {
      await openExecution(page, fixture.practiceId)
      await page.getByRole('button', { name: 'Empezar' }).click()
      await expect(page.locator('[data-note-index]')).toHaveCount(6 * notesPerBar)

      expect(await notesOutsideTheirBar(page, notesPerBar)).toEqual([])
    })
  })
}
