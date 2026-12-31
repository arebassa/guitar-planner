import { test, expect, type Page } from '@playwright/test'
import {
  createCategory,
  archiveCategory,
  createExercise,
  deleteExercise,
  createChord,
  deleteChord,
  createPinnedTemplate,
  deleteTemplate,
  generatePractice,
  deletePractice,
  openExecution,
} from './helpers/api'

// Song accompaniment in chord_progression exercises (ADR-0085). All data is synthetic.
const API = process.env['API_URL'] ?? 'http://e2e-backend:3000'
const SHOTS = 'screenshots'

async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`)
  return (res.status === 204 ? undefined : await res.json()) as T
}

const pattern = (name: string, bars: number, cells: number[]) =>
  api<{ id: string }>('/library/strumming-patterns', 'POST', {
    name,
    timeSignature: '4/4',
    subdivision: 'eighth',
    bars,
    generationMode: 'fixed',
    randomConstraints: null,
    pattern: cells.map((beat) => ({ beat, stroke: 'down' })),
  })

interface Fixture {
  stamp: string
  categoryId: string
  chords: Record<string, string>
  madeChords: string[]
  changes: { id: string }
  eighths: { id: string }
  eighthsName: string
}

async function fixture(): Promise<Fixture> {
  const stamp = `${Date.now()}`
  const category = await createCategory(`E2E songs ${stamp}`)
  const library = await api<{ id: string; name: string }[]>('/library/chords')
  const chords: Record<string, string> = {}
  const madeChords: string[] = []
  for (const name of ['G', 'D', 'Em', 'C']) {
    let found = library.find((c) => c.name === name)
    if (!found) {
      found = await createChord(name)
      madeChords.push(found.id)
    }
    chords[name] = found.id
  }
  const eighthsName = `E2E eighths ${stamp}`
  return {
    stamp,
    categoryId: category.id,
    chords,
    madeChords,
    changes: await pattern(`E2E one per change ${stamp}`, 4, [0, 8, 12, 16, 24, 28]),
    eighths: await pattern(eighthsName, 1, [0, 1, 2, 3, 4, 5, 6, 7]),
    eighthsName,
  }
}

async function teardown(f: Fixture, exerciseId?: string): Promise<void> {
  if (exerciseId) await deleteExercise(exerciseId)
  for (const id of [f.changes.id, f.eighths.id]) {
    await api(`/library/strumming-patterns/${id}`, 'DELETE').catch(() => {})
  }
  for (const id of f.madeChords) await deleteChord(id).catch(() => {})
  await archiveCategory(f.categoryId)
}

const SONG_NAMES = ['G', 'D', 'Em', 'C', 'G', 'D']
const songPayload = (f: Fixture) => ({
  version: 2,
  harmony: 'chords',
  chords: [4, 2, 2, 4, 2, 2].map((beats, i) => ({ chordId: f.chords[SONG_NAMES[i]!], beats })),
  strummingPatternRef: f.changes.id,
})

const bar = (page: Page, number: number) => page.locator(`[data-bar="${number}"] .segment-label`)

test('writes a song section by chords in the web, with a variation', async ({ page }) => {
  const f = await fixture()
  let exerciseId: string | undefined
  try {
    const seed = await createExercise({
      name: `E2E section ${f.stamp}`,
      type: 'chord_progression',
      categoryIds: [f.categoryId],
      bpm: 60,
      payload: {
        ...songPayload(f),
        chords: [{ chordId: f.chords['G'], beats: 4 }],
      },
    })
    exerciseId = seed.id
    await page.goto(`/exercises/${seed.id}/edit`)
    const form = page.locator('app-chord-progression-exercise-form')
    const rows = form.locator('app-progression-chords-editor li')
    await expect(rows).toHaveCount(1)

    const search = form.locator('#field-chord-search')
    async function add(name: string) {
      const before = await rows.count()
      await search.click()
      await page.getByRole('searchbox').fill(name)
      await page.getByRole('option', { name, exact: true }).click()
      await expect(rows).toHaveCount(before + 1)
    }
    for (const name of ['D', 'Em', 'C', 'G', 'D']) await add(name)
    const beats = [undefined, 2, 2, undefined, 2, 2]
    for (const [i, value] of beats.entries()) {
      if (value === undefined) continue
      const input = rows.nth(i).locator('p-inputnumber input')
      await input.fill(String(value))
      await input.blur()
    }

    // Repeat, reorder and delete one appearance without touching the others.
    await rows.nth(0).getByRole('button', { name: 'Duplicar' }).click()
    await expect(rows).toHaveCount(7)
    await rows.nth(1).getByRole('button', { name: 'Bajar' }).click()
    await expect(rows.nth(2).locator('.name')).toHaveText('G')
    await rows.nth(2).getByRole('button', { name: 'Eliminar' }).click()
    await expect(rows.locator('.name')).toHaveText(['G', 'D', 'Em', 'C', 'G', 'D'])

    // The preview shows the interior changes on their pulse.
    await expect(bar(page, 2)).toHaveText(['D', 'Em'])
    await expect(page.locator('[data-bar="2"] .segment').nth(1)).toHaveAttribute('data-pulse', '3')
    await expect(form).toContainText('Una vuelta: 16 pulsos, 16 s a 60 BPM')

    // Switching mode drops nothing until saving, and says so.
    await form.getByRole('button', { name: 'Por grados' }).click()
    await expect(form).toContainText('se descartarán los acordes')
    await form.getByRole('button', { name: 'Por acordes' }).click()
    await expect(rows).toHaveCount(6)

    await form.getByRole('button', { name: 'Añadir variación' }).click()
    await form.locator('#field-var-name').fill('Corcheas a 80')
    await form.locator('.variation-form p-inputnumber input').fill('80')
    await form.locator('.variation-form p-select').click()
    await page.getByRole('option', { name: f.eighthsName }).click()
    await form.locator('.variation-form').getByRole('button', { name: 'Guardar' }).click()
    await expect(form.getByTestId('variation-effective')).toContainText(f.eighthsName)
    await expect(form.getByTestId('variation-effective')).toContainText('80 BPM')

    await page.getByRole('button', { name: 'Guardar', exact: true }).first().click()
    await page.waitForURL('**/exercises')
    const saved = await api<{ bpm: number; payload: { chords: { beats?: number }[] } }>(
      `/exercises/${seed.id}`,
    )
    expect(saved.bpm).toBe(60)
    expect(saved.payload.chords.map((c) => c.beats ?? null)).toEqual([4, 2, 2, null, 2, 2])

    await page.goto(`/print/exercise/${seed.id}`)
    await expect(bar(page, 4)).toHaveText(['G', 'D'])
  } finally {
    await teardown(f, exerciseId)
  }
})

test('plays the frozen section with one clock, pausing before a change', async ({ page }) => {
  const f = await fixture()
  let exerciseId: string | undefined
  let templateId: string | undefined
  let practiceId: string | undefined
  try {
    const exercise = await createExercise({
      name: `E2E play ${f.stamp}`,
      type: 'chord_progression',
      categoryIds: [f.categoryId],
      bpm: 60,
      payload: songPayload(f),
    })
    exerciseId = exercise.id
    templateId = (await createPinnedTemplate(`E2E play ${f.stamp}`, exercise.id)).id
    practiceId = (await generatePractice(templateId)).id

    // A later edit must not reach the Practice, even without the library pattern.
    await api(`/exercises/${exercise.id}`, 'PATCH', {
      payload: { ...songPayload(f), chords: [{ chordId: f.chords['C'], beats: 4 }] },
    })
    await page.route('**/library/strumming-patterns/**', (route) => route.abort())

    await page.clock.install()
    await openExecution(page, practiceId)
    const main = page.locator('.chord-main')
    await page.getByRole('button', { name: 'Empezar', exact: true }).click()
    await expect(main).toHaveText('G')
    await page.clock.pauseAt(new Date(Date.now() + 500))
    const position = () => page.locator('.pos-counter').textContent()
    await expect(page.locator('[data-bar="2"] .segment-label')).toHaveText(['D', 'Em'])

    // Walk to just before the first change and pause there.
    while (!(await page.locator('.remaining').textContent())!.trim().endsWith(' 1')) {
      await page.clock.runFor(500)
    }
    await page.locator('.exercise-shell__actions .pi-pause').click()
    await page.clock.runFor(20_000)
    expect(await position()).toBe('1 / 6')
    await page.locator('.exercise-shell__actions .pi-play').click()
    await page.clock.runFor(1500)
    await expect(main).toHaveText('D')
    await page.clock.runFor(2000)
    await expect(main).toHaveText('Em')
    await expect(page.locator('.next-preview')).toHaveText('→ C')
    await expect(page.locator('.cell--active')).toHaveCount(1)
  } finally {
    await page.clock.resume().catch(() => {})
    if (practiceId) await deletePractice(practiceId)
    if (templateId) await deleteTemplate(templateId)
    await teardown(f, exerciseId)
  }
})

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'ipad-portrait', width: 810, height: 1080 },
  { name: 'ipad-landscape', width: 1080, height: 810 },
  { name: 'desktop', width: 1440, height: 900 },
]

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => {
    const wide = [
      ...document.querySelectorAll('app-progression-bars, app-progression-chords-editor'),
    ]
    return [
      document.documentElement.scrollWidth - window.innerWidth,
      ...wide.map((el) => el.scrollWidth - el.clientWidth),
    ]
  })
  expect(Math.max(...overflow)).toBeLessThanOrEqual(1)
}

test('fits long chord names on phone, iPad and desktop', async ({ page }) => {
  const f = await fixture()
  let exerciseId: string | undefined
  let templateId: string | undefined
  let practiceId: string | undefined
  try {
    const long = await createChord(`Cmaj7(add13)/G ${f.stamp.slice(-5)}`)
    f.madeChords.push(long.id)
    const exercise = await createExercise({
      name: `E2E layout ${f.stamp}`,
      type: 'chord_progression',
      categoryIds: [f.categoryId],
      bpm: 60,
      payload: {
        ...songPayload(f),
        chords: [long.id, f.chords['D'], long.id, long.id].map((chordId, i) => ({
          chordId,
          beats: i === 0 ? 1 : i === 1 ? 1 : 6,
        })),
        strummingPatternRef: f.eighths.id,
      },
    })
    exerciseId = exercise.id
    templateId = (await createPinnedTemplate(`E2E layout ${f.stamp}`, exercise.id)).id
    practiceId = (await generatePractice(templateId)).id

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport)
      await page.goto(`/exercises/${exercise.id}/edit`)
      await expect(page.locator('app-progression-chords-editor li')).toHaveCount(4)
      await expectNoSidewaysScroll(page)
      await page.screenshot({ path: `${SHOTS}/form-${viewport.name}.png`, fullPage: true })

      await openExecution(page, practiceId)
      const start = page.getByRole('button', { name: 'Empezar', exact: true })
      await expect(start.or(page.locator('.chord-main'))).toBeVisible()
      if (await start.isVisible()) await start.click()
      await expect(page.locator('.chord-main')).toBeVisible()
      await expectNoSidewaysScroll(page)
      // Labels of one bar never cover each other.
      const boxes = await page
        .locator('[data-bar="1"] .segment')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
      for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i].left).toBeGreaterThanOrEqual(boxes[i - 1].right - 1)
      }
      await page.screenshot({ path: `${SHOTS}/execution-${viewport.name}.png` })
    }

    await page.goto('/practices/quick')
    await page
      .locator('app-row-card', { hasText: `E2E layout ${f.stamp}` })
      .getByRole('button', { name: 'Ver' })
      .click()
    const detail = page.locator('app-chord-progression-screen-renderer')
    await expect(detail).toContainText(long.name)
    await expectNoSidewaysScroll(page)
    await page.screenshot({ path: `${SHOTS}/detail-desktop.png`, fullPage: true })
  } finally {
    if (practiceId) await deletePractice(practiceId)
    if (templateId) await deleteTemplate(templateId)
    await teardown(f, exerciseId)
  }
})
